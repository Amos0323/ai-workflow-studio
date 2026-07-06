import type { Approval, Workflow } from "@prisma/client";
import type { WorkflowEdge, WorkflowNode } from "../src/shared/types";
import { classifyInput, evaluateCondition } from "./ai";
import { parseJson, prisma } from "./db";
import { runMockIntegration } from "./mockIntegrations";

type ExecutionContext = Record<string, unknown> & {
  trigger: Record<string, unknown>;
  classification?: Awaited<ReturnType<typeof classifyInput>>;
  lastAction?: unknown;
};

function nextNode(edges: WorkflowEdge[], nodeId: string, branch?: boolean) {
  const candidates = edges.filter((edge) => edge.source === nodeId);
  if (branch === undefined) return candidates[0]?.target;
  const expected = branch ? "yes" : "no";
  return (
    candidates.find(
      (edge) =>
        edge.sourceHandle?.toLowerCase() === expected ||
        String(edge.label ?? "").toLowerCase() === expected
    )?.target ?? candidates[branch ? 0 : 1]?.target
  );
}

async function createLog(
  runId: string,
  node: WorkflowNode,
  status: string,
  message: string,
  details: {
    input?: unknown;
    output?: unknown;
    error?: string;
    durationMs?: number;
  } = {}
) {
  return prisma.stepLog.create({
    data: {
      runId,
      nodeId: node.id,
      nodeName: node.data.label,
      nodeType: node.type ?? "unknown",
      status,
      message,
      inputJson: details.input === undefined ? null : JSON.stringify(details.input),
      outputJson: details.output === undefined ? null : JSON.stringify(details.output),
      error: details.error,
      durationMs: details.durationMs
    }
  });
}

export async function executeWorkflow(
  workflow: Workflow,
  input: Record<string, unknown>,
  options: { existingRunId?: string; startAfterNodeId?: string } = {}
) {
  const nodes = parseJson<WorkflowNode[]>(workflow.nodesJson, []);
  const edges = parseJson<WorkflowEdge[]>(workflow.edgesJson, []);
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const run = options.existingRunId
    ? await prisma.workflowRun.update({
        where: { id: options.existingRunId },
        data: { status: "RUNNING" }
      })
    : await prisma.workflowRun.create({
        data: { workflowId: workflow.id, inputJson: JSON.stringify(input), status: "RUNNING" }
      });
  const context: ExecutionContext = { trigger: input, ...input };
  const existingLogs = options.existingRunId
    ? await prisma.stepLog.findMany({ where: { runId: run.id }, orderBy: { createdAt: "asc" } })
    : [];
  for (const log of existingLogs) {
    if (log.nodeType === "aiClassification" && log.outputJson) {
      context.classification = parseJson(log.outputJson, undefined);
    }
    if (log.nodeType === "action" && log.outputJson) context.lastAction = parseJson(log.outputJson, undefined);
  }

  let currentId: string | undefined = options.startAfterNodeId
    ? nextNode(edges, options.startAfterNodeId)
    : nodes.find((node) => node.type === "trigger")?.id ?? nodes[0]?.id;
  let fallbackUsed = run.fallbackUsed;
  let steps = 0;

  while (currentId && steps < Math.max(nodes.length * 2, 12)) {
    steps += 1;
    const node = byId.get(currentId);
    if (!node) throw new Error(`Workflow node ${currentId} was not found.`);
    const started = Date.now();

    try {
      switch (node.type) {
        case "trigger": {
          await createLog(run.id, node, "COMPLETED", "Trigger payload received.", {
            input,
            output: input,
            durationMs: Date.now() - started
          });
          currentId = nextNode(edges, node.id);
          break;
        }
        case "aiClassification": {
          const classification = await classifyInput(input, {
            instructions: node.data.config.instructions,
            categories: node.data.config.categories
          });
          context.classification = classification;
          fallbackUsed ||= classification.source === "fallback";
          await createLog(
            run.id,
            node,
            "COMPLETED",
            classification.source === "fallback"
              ? "AI unavailable; deterministic fallback completed the classification."
              : "Request classified with the OpenAI Responses API.",
            { input, output: classification, durationMs: Date.now() - started }
          );
          currentId = nextNode(edges, node.id);
          break;
        }
        case "condition": {
          const matched = evaluateCondition(context, node.data.config);
          await createLog(run.id, node, "COMPLETED", `Condition matched ${matched ? "Yes" : "No"}.`, {
            input: context,
            output: { matched },
            durationMs: Date.now() - started
          });
          currentId = nextNode(edges, node.id, matched);
          break;
        }
        case "humanApproval": {
          const recommendation = {
            title: node.data.label,
            summary:
              context.classification?.category === "Access"
                ? "Route to Oracle Learning Cloud administrator"
                : `Continue ${workflow.name}`,
            ...context.classification,
            request: input
          };
          const approval = await prisma.approval.create({
            data: {
              runId: run.id,
              nodeId: node.id,
              title: node.data.label,
              recommendationJson: JSON.stringify(recommendation)
            }
          });
          await createLog(run.id, node, "WAITING_APPROVAL", "Workflow paused for a human decision.", {
            input: recommendation,
            output: { approvalId: approval.id },
            durationMs: Date.now() - started
          });
          await prisma.workflowRun.update({
            where: { id: run.id },
            data: { status: "AWAITING_APPROVAL", fallbackUsed }
          });
          return { runId: run.id, status: "AWAITING_APPROVAL", approvalId: approval.id };
        }
        case "action": {
          const integration = node.data.config.integration ?? "slack";
          const result = await runMockIntegration(
            integration,
            node.data.config.action ?? "notify",
            input
          );
          context.lastAction = result;
          await createLog(run.id, node, "COMPLETED", result.message, {
            input,
            output: result,
            durationMs: Date.now() - started
          });
          currentId = nextNode(edges, node.id);
          break;
        }
        case "end": {
          await createLog(run.id, node, "COMPLETED", "Workflow completed.", {
            output: context,
            durationMs: Date.now() - started
          });
          currentId = undefined;
          break;
        }
        default:
          throw new Error(`Unsupported node type: ${String(node.type)}`);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown execution error";
      await createLog(run.id, node, "FAILED", "Step failed.", {
        error: message,
        durationMs: Date.now() - started
      });
      await prisma.workflowRun.update({
        where: { id: run.id },
        data: { status: "FAILED", completedAt: new Date(), fallbackUsed }
      });
      return { runId: run.id, status: "FAILED", error: message };
    }
  }

  if (steps >= Math.max(nodes.length * 2, 12)) {
    await prisma.workflowRun.update({
      where: { id: run.id },
      data: { status: "FAILED", completedAt: new Date(), fallbackUsed }
    });
    return { runId: run.id, status: "FAILED", error: "Execution safety limit reached." };
  }

  await prisma.workflowRun.update({
    where: { id: run.id },
    data: {
      status: "SUCCEEDED",
      completedAt: new Date(),
      outputJson: JSON.stringify(context),
      fallbackUsed
    }
  });
  return { runId: run.id, status: "SUCCEEDED", output: context };
}

export async function decideApproval(approval: Approval, decision: "APPROVED" | "REJECTED", note?: string) {
  const updated = await prisma.approval.update({
    where: { id: approval.id },
    data: { status: decision, decisionNote: note, decidedAt: new Date() }
  });
  await prisma.stepLog.updateMany({
    where: { runId: approval.runId, nodeId: approval.nodeId, status: "WAITING_APPROVAL" },
    data: {
      status: decision === "APPROVED" ? "COMPLETED" : "REJECTED",
      message: decision === "APPROVED" ? "Human approved the recommendation." : "Human rejected the recommendation."
    }
  });
  if (decision === "REJECTED") {
    await prisma.workflowRun.update({
      where: { id: approval.runId },
      data: { status: "FAILED", completedAt: new Date() }
    });
    return { approval: updated, status: "REJECTED" };
  }
  const run = await prisma.workflowRun.findUniqueOrThrow({
    where: { id: approval.runId },
    include: { workflow: true }
  });
  return executeWorkflow(run.workflow, parseJson(run.inputJson, {}), {
    existingRunId: run.id,
    startAfterNodeId: approval.nodeId
  });
}
