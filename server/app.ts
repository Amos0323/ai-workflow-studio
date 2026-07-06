import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import { ZodError } from "zod";
import { decideApproval, executeWorkflow } from "./engine";
import { parseJson, prisma } from "./db";
import {
  approvalDecisionSchema,
  createWorkflowSchema,
  runWorkflowSchema,
  updateWorkflowSchema
} from "./schemas";
import { serializeApproval, serializeLog, serializeRun } from "./serializers";

export const app = express();
app.use(cors());
app.use(express.json({ limit: "1mb" }));

app.get("/health", (_request, response) => {
  response.json({ ok: true, service: "relay-api" });
});

app.get("/api/dashboard", async (_request, response) => {
  const [totalWorkflows, successfulRuns, failedRuns, pendingApprovals, workflows, recentRuns, approvals] =
    await Promise.all([
      prisma.workflow.count(),
      prisma.workflowRun.count({ where: { status: "SUCCEEDED" } }),
      prisma.workflowRun.count({ where: { status: "FAILED" } }),
      prisma.approval.count({ where: { status: "PENDING" } }),
      prisma.workflow.findMany({
        include: {
          runs: { orderBy: { startedAt: "desc" }, take: 20 }
        },
        orderBy: { updatedAt: "desc" }
      }),
      prisma.workflowRun.findMany({
        include: { workflow: true, _count: { select: { logs: true } } },
        orderBy: { startedAt: "desc" },
        take: 5
      }),
      prisma.approval.findMany({
        where: { status: "PENDING" },
        include: {
          run: { include: { workflow: true, logs: { orderBy: { createdAt: "asc" } } } }
        },
        orderBy: { createdAt: "asc" },
        take: 3
      })
    ]);

  response.json({
    stats: { totalWorkflows, successfulRuns, failedRuns, pendingApprovals },
    workflows: workflows.map((workflow) => {
      const completed = workflow.runs.filter((run) => ["SUCCEEDED", "FAILED"].includes(run.status));
      const succeeded = completed.filter((run) => run.status === "SUCCEEDED").length;
      return {
        id: workflow.id,
        name: workflow.name,
        description: workflow.description,
        status: workflow.status,
        updatedAt: workflow.updatedAt.toISOString(),
        sampleInput: parseJson(workflow.sampleInput, {}),
        runCount: workflow.runs.length,
        successRate: completed.length ? Math.round((succeeded / completed.length) * 100) : 100,
        lastRun: workflow.runs[0]
          ? { status: workflow.runs[0].status, startedAt: workflow.runs[0].startedAt.toISOString() }
          : null
      };
    }),
    recentRuns: recentRuns.map(serializeRun),
    pendingApprovals: approvals.map(serializeApproval)
  });
});

app.get("/api/workflows", async (_request, response) => {
  const workflows = await prisma.workflow.findMany({ orderBy: { updatedAt: "desc" } });
  response.json(
    workflows.map((workflow) => ({
      id: workflow.id,
      name: workflow.name,
      description: workflow.description,
      status: workflow.status,
      updatedAt: workflow.updatedAt.toISOString(),
      sampleInput: parseJson(workflow.sampleInput, {})
    }))
  );
});

app.post("/api/workflows", async (request, response) => {
  const body = createWorkflowSchema.parse(request.body);
  const template = body.templateId
    ? await prisma.workflow.findUnique({ where: { id: body.templateId } })
    : null;
  const workflow = await prisma.workflow.create({
    data: {
      name: body.name,
      description: body.description,
      nodesJson:
        template?.nodesJson ??
        JSON.stringify([
          { id: "trigger-1", type: "trigger", position: { x: 80, y: 160 }, data: { label: "New request", config: {} } },
          { id: "end-1", type: "end", position: { x: 460, y: 160 }, data: { label: "Complete", config: {} } }
        ]),
      edgesJson:
        template?.edgesJson ??
        JSON.stringify([{ id: "e-trigger-end", source: "trigger-1", target: "end-1" }]),
      sampleInput: template?.sampleInput ?? JSON.stringify({ request: "Example business request" })
    }
  });
  response.status(201).json({ id: workflow.id });
});

app.get("/api/workflows/:id", async (request, response) => {
  const workflow = await prisma.workflow.findUniqueOrThrow({ where: { id: request.params.id } });
  response.json({
    id: workflow.id,
    name: workflow.name,
    description: workflow.description,
    status: workflow.status,
    updatedAt: workflow.updatedAt.toISOString(),
    sampleInput: parseJson(workflow.sampleInput, {}),
    nodes: parseJson(workflow.nodesJson, []),
    edges: parseJson(workflow.edgesJson, [])
  });
});

app.put("/api/workflows/:id", async (request, response) => {
  const body = updateWorkflowSchema.parse(request.body);
  const workflow = await prisma.workflow.update({
    where: { id: request.params.id },
    data: {
      name: body.name,
      description: body.description,
      nodesJson: JSON.stringify(body.nodes),
      edgesJson: JSON.stringify(body.edges)
    }
  });
  response.json({ id: workflow.id, updatedAt: workflow.updatedAt.toISOString() });
});

app.post("/api/workflows/:id/run", async (request, response) => {
  const body = runWorkflowSchema.parse(request.body);
  const workflow = await prisma.workflow.findUniqueOrThrow({ where: { id: request.params.id } });
  const result = await executeWorkflow(workflow, body.input);
  response.status(202).json(result);
});

app.get("/api/runs", async (_request, response) => {
  const runs = await prisma.workflowRun.findMany({
    include: { workflow: true, _count: { select: { logs: true } } },
    orderBy: { startedAt: "desc" },
    take: 100
  });
  response.json(runs.map(serializeRun));
});

app.get("/api/runs/:id", async (request, response) => {
  const run = await prisma.workflowRun.findUniqueOrThrow({
    where: { id: request.params.id },
    include: {
      workflow: true,
      logs: { orderBy: { createdAt: "asc" } },
      approvals: true
    }
  });
  response.json({
    id: run.id,
    status: run.status,
    fallbackUsed: run.fallbackUsed,
    startedAt: run.startedAt.toISOString(),
    completedAt: run.completedAt?.toISOString() ?? null,
    input: parseJson(run.inputJson, {}),
    output: parseJson(run.outputJson, null),
    workflow: { id: run.workflow.id, name: run.workflow.name },
    logs: run.logs.map(serializeLog),
    approvals: run.approvals.map((approval) => ({
      id: approval.id,
      status: approval.status,
      title: approval.title
    }))
  });
});

app.get("/api/approvals", async (_request, response) => {
  const approvals = await prisma.approval.findMany({
    include: {
      run: { include: { workflow: true, logs: { orderBy: { createdAt: "asc" } } } }
    },
    orderBy: [{ status: "desc" }, { createdAt: "desc" }]
  });
  response.json(approvals.map(serializeApproval));
});

app.post("/api/approvals/:id/decision", async (request, response) => {
  const body = approvalDecisionSchema.parse(request.body);
  const approval = await prisma.approval.findUniqueOrThrow({ where: { id: request.params.id } });
  if (approval.status !== "PENDING") {
    response.status(409).json({ error: "This approval has already been decided." });
    return;
  }
  response.json(await decideApproval(approval, body.decision, body.note));
});

app.use((error: unknown, _request: Request, response: Response, _next: NextFunction) => {
  if (error instanceof ZodError) {
    response.status(400).json({ error: "Validation failed.", issues: error.flatten() });
    return;
  }
  const status =
    typeof error === "object" && error && "code" in error && error.code === "P2025" ? 404 : 500;
  console.error(error);
  response.status(status).json({
    error: status === 404 ? "Resource not found." : "Something went wrong while processing the request."
  });
});
