import { z } from "zod";

const positionSchema = z.object({ x: z.number(), y: z.number() });

export const workflowNodeSchema = z.object({
  id: z.string().min(1),
  type: z.enum(["trigger", "aiClassification", "condition", "humanApproval", "action", "end"]),
  position: positionSchema,
  data: z.object({
    label: z.string().min(1).max(100),
    description: z.string().optional(),
    config: z.record(z.unknown()).default({})
  })
});

export const workflowEdgeSchema = z.object({
  id: z.string().min(1),
  source: z.string().min(1),
  target: z.string().min(1),
  sourceHandle: z.string().nullable().optional(),
  label: z.union([z.string(), z.number()]).optional()
});

export const updateWorkflowSchema = z.object({
  name: z.string().min(3).max(100).optional(),
  description: z.string().max(280).optional(),
  nodes: z.array(workflowNodeSchema).min(1),
  edges: z.array(workflowEdgeSchema)
});

export const createWorkflowSchema = z.object({
  name: z.string().min(3).max(100),
  description: z.string().max(280).default("Custom business automation"),
  templateId: z.string().optional()
});

export const runWorkflowSchema = z.object({
  input: z.record(z.unknown()).default({})
});

export const approvalDecisionSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED"]),
  note: z.string().max(500).optional()
});
