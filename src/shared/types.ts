import type { Edge, Node } from "@xyflow/react";

export const nodeKinds = [
  "trigger",
  "aiClassification",
  "condition",
  "humanApproval",
  "action",
  "end"
] as const;

export type NodeKind = (typeof nodeKinds)[number];

export type NodeConfig = {
  instructions?: string;
  categories?: string[];
  field?: string;
  operator?: "equals" | "contains" | "greaterThan";
  value?: string | number | boolean;
  integration?: "gmail" | "slack" | "whatsapp" | "oracle";
  action?: string;
  fallback?: "humanApproval" | "keywordClassification";
};

export type WorkflowNodeData = {
  label: string;
  description?: string;
  config: NodeConfig;
};

export type WorkflowNode = Node<WorkflowNodeData, NodeKind>;
export type WorkflowEdge = Edge;

export type WorkflowSummary = {
  id: string;
  name: string;
  description: string;
  status: string;
  updatedAt: string;
  sampleInput: Record<string, unknown>;
  runCount: number;
  successRate: number;
  lastRun: { status: string; startedAt: string } | null;
};

export type WorkflowDetail = Omit<WorkflowSummary, "runCount" | "successRate" | "lastRun"> & {
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
};

export type RunSummary = {
  id: string;
  status: string;
  fallbackUsed: boolean;
  startedAt: string;
  completedAt: string | null;
  workflow: { id: string; name: string };
  logsCount: number;
};

export type StepLogDto = {
  id: string;
  nodeId: string;
  nodeName: string;
  nodeType: string;
  status: string;
  message: string;
  input: unknown;
  output: unknown;
  error: string | null;
  durationMs: number | null;
  createdAt: string;
};

export type ApprovalDto = {
  id: string;
  nodeId: string;
  title: string;
  status: string;
  recommendation: Record<string, unknown>;
  decisionNote: string | null;
  createdAt: string;
  run: {
    id: string;
    workflow: { id: string; name: string };
    logs: StepLogDto[];
  };
};

export type DashboardData = {
  stats: {
    totalWorkflows: number;
    successfulRuns: number;
    failedRuns: number;
    pendingApprovals: number;
  };
  workflows: WorkflowSummary[];
  recentRuns: RunSummary[];
  pendingApprovals: ApprovalDto[];
};
