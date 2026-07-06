import {
  Bot,
  CircleStop,
  GitBranch,
  MousePointerClick,
  Send,
  UserCheck
} from "lucide-react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import type { NodeKind, WorkflowNode as WorkflowNodeType } from "../../shared/types";

export const nodeMeta: Record<
  NodeKind,
  { label: string; description: string; icon: typeof Bot; color: string }
> = {
  trigger: { label: "Trigger", description: "Starts when an event occurs", icon: MousePointerClick, color: "purple" },
  aiClassification: { label: "AI classification", description: "Categorizes input using AI", icon: Bot, color: "blue" },
  condition: { label: "Condition", description: "Routes on a true or false outcome", icon: GitBranch, color: "amber" },
  humanApproval: { label: "Human approval", description: "Waits for a person to review", icon: UserCheck, color: "orange" },
  action: { label: "Action", description: "Performs a mock integration", icon: Send, color: "teal" },
  end: { label: "End", description: "Ends the workflow", icon: CircleStop, color: "slate" }
};

export function WorkflowNode({ data, type, selected }: NodeProps<WorkflowNodeType>) {
  const meta = nodeMeta[type];
  const Icon = meta.icon;
  return (
    <div className={`flow-node ${selected ? "selected" : ""}`}>
      {type !== "trigger" ? <Handle type="target" position={Position.Left} /> : null}
      <span className={`flow-node-icon ${meta.color}`}><Icon size={18} /></span>
      <span>
        <small>{meta.label}</small>
        <strong>{data.label}</strong>
      </span>
      {type !== "end" ? <Handle type="source" position={Position.Right} id={type === "condition" ? "yes" : undefined} /> : null}
      {type === "condition" ? <Handle type="source" position={Position.Bottom} id="no" /> : null}
    </div>
  );
}
