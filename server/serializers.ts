import type { Approval, StepLog, Workflow, WorkflowRun } from "@prisma/client";
import { parseJson } from "./db";

export function serializeLog(log: StepLog) {
  return {
    ...log,
    createdAt: log.createdAt.toISOString(),
    input: parseJson(log.inputJson, null),
    output: parseJson(log.outputJson, null),
    inputJson: undefined,
    outputJson: undefined
  };
}

export function serializeApproval(
  approval: Approval & {
    run: WorkflowRun & { workflow: Workflow; logs: StepLog[] };
  }
) {
  return {
    ...approval,
    createdAt: approval.createdAt.toISOString(),
    decidedAt: approval.decidedAt?.toISOString() ?? null,
    recommendation: parseJson<Record<string, unknown>>(approval.recommendationJson, {}),
    recommendationJson: undefined,
    run: {
      id: approval.run.id,
      workflow: { id: approval.run.workflow.id, name: approval.run.workflow.name },
      logs: approval.run.logs.map(serializeLog)
    }
  };
}

export function serializeRun(
  run: WorkflowRun & { workflow: Workflow; _count: { logs: number } }
) {
  return {
    id: run.id,
    status: run.status,
    fallbackUsed: run.fallbackUsed,
    startedAt: run.startedAt.toISOString(),
    completedAt: run.completedAt?.toISOString() ?? null,
    workflow: { id: run.workflow.id, name: run.workflow.name },
    logsCount: run._count.logs
  };
}
