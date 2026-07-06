import {
  addEdge,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ReactFlow,
  useEdgesState,
  useNodesState,
  type Connection,
  type NodeTypes
} from "@xyflow/react";
import { ArrowLeft, Check, GripVertical, LoaderCircle, Play, Save } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AsyncState } from "../../components/AsyncState";
import { useApi } from "../../hooks/useApi";
import { api } from "../../lib/api";
import type {
  NodeConfig,
  NodeKind,
  WorkflowDetail,
  WorkflowEdge,
  WorkflowNode as WorkflowNodeType
} from "../../shared/types";
import { nodeMeta, WorkflowNode } from "./WorkflowNode";

const nodeTypes: NodeTypes = {
  trigger: WorkflowNode,
  aiClassification: WorkflowNode,
  condition: WorkflowNode,
  humanApproval: WorkflowNode,
  action: WorkflowNode,
  end: WorkflowNode
};

const defaultConfigs: Record<NodeKind, NodeConfig> = {
  trigger: {},
  aiClassification: {
    instructions: "Classify the business request and flag decisions that need human review.",
    categories: ["Access", "Content", "Assignment", "Other"],
    fallback: "humanApproval"
  },
  condition: { field: "classification.needsApproval", operator: "equals", value: true },
  humanApproval: {},
  action: { integration: "slack", action: "notify_operations" },
  end: {}
};

export function WorkflowBuilderPage() {
  const { workflowId = "" } = useParams();
  const { data, loading, error } = useApi<WorkflowDetail>(`/api/workflows/${workflowId}`);
  const [nodes, setNodes, onNodesChange] = useNodesState<WorkflowNodeType>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<WorkflowEdge>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (!data) return;
    setNodes(data.nodes);
    setEdges(data.edges);
    setSelectedId(data.nodes.find((item) => item.type === "aiClassification")?.id ?? data.nodes[0]?.id ?? null);
  }, [data, setEdges, setNodes]);

  const selected = useMemo(() => nodes.find((item) => item.id === selectedId), [nodes, selectedId]);
  const onConnect = useCallback((connection: Connection) => setEdges((current) => addEdge({ ...connection, type: "smoothstep" }, current)), [setEdges]);

  function addNode(type: NodeKind) {
    const id = `${type}-${crypto.randomUUID().slice(0, 8)}`;
    const next: WorkflowNodeType = {
      id,
      type,
      position: { x: 260 + (nodes.length % 3) * 230, y: 100 + nodes.length * 90 },
      data: { label: nodeMeta[type].label, config: { ...defaultConfigs[type] } }
    };
    setNodes((current) => [...current, next]);
    setSelectedId(id);
  }

  function updateSelected(patch: { label?: string; config?: Partial<NodeConfig> }) {
    if (!selectedId) return;
    setNodes((current) =>
      current.map((item) =>
        item.id === selectedId
          ? {
              ...item,
              data: {
                ...item.data,
                label: patch.label ?? item.data.label,
                config: { ...item.data.config, ...patch.config }
              }
            }
          : item
      )
    );
    setSaved(false);
  }

  async function save() {
    if (!data) return;
    setSaving(true);
    await api(`/api/workflows/${data.id}`, {
      method: "PUT",
      body: JSON.stringify({ name: data.name, description: data.description, nodes, edges })
    });
    setSaving(false);
    setSaved(true);
  }

  async function run() {
    if (!data) return;
    await save();
    const result = await api<{ runId: string; status: string }>(`/api/workflows/${data.id}/run`, {
      method: "POST",
      body: JSON.stringify({ input: data.sampleInput })
    });
    navigate(result.status === "AWAITING_APPROVAL" ? "/approvals" : `/runs/${result.runId}`);
  }

  if (!data) return <AsyncState loading={loading} error={error} />;

  return (
    <div className="builder-page">
      <header className="builder-header">
        <Link to="/workflows" aria-label="Back to workflows"><ArrowLeft size={20} /></Link>
        <div className="builder-title">
          <h1>{data.name}</h1>
          <span>{saved ? <><Check size={14} /> Saved just now</> : "Unsaved changes"}</span>
        </div>
        <div className="builder-actions">
          <button className="button ghost" onClick={() => void save()} disabled={saving}>
            {saving ? <LoaderCircle className="spin" size={16} /> : <Save size={16} />} Save
          </button>
          <button className="button primary" onClick={() => void run()}>
            <Play size={16} /> Run workflow
          </button>
        </div>
      </header>

      <div className="builder-grid">
        <aside className="node-palette">
          <h2>Add a step</h2>
          <p>Choose a step to add it to the canvas.</p>
          {Object.entries(nodeMeta).map(([type, meta]) => {
            const Icon = meta.icon;
            return (
              <button key={type} className="palette-item" onClick={() => addNode(type as NodeKind)}>
                <GripVertical size={15} className="grip" />
                <span className={`palette-icon ${meta.color}`}><Icon size={18} /></span>
                <span><strong>{meta.label}</strong><small>{meta.description}</small></span>
              </button>
            );
          })}
        </aside>

        <section className="flow-canvas">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeClick={(_event, node) => setSelectedId(node.id)}
            fitView
            minZoom={0.35}
            maxZoom={1.7}
            defaultEdgeOptions={{ type: "smoothstep", style: { stroke: "#66706d", strokeWidth: 1.5 } }}
          >
            <Background variant={BackgroundVariant.Dots} gap={18} size={1} color="#d8dbd5" />
            <Controls position="bottom-right" showInteractive={false} />
            <MiniMap position="bottom-left" nodeColor="#0D5C54" maskColor="rgba(247,247,242,.76)" />
          </ReactFlow>
          <div className="canvas-status">{nodes.length} steps · {edges.length} connections</div>
        </section>

        <aside className="inspector">
          <h2>Configure step</h2>
          {selected ? (
            <>
              <div className="inspector-type">
                <span className={`palette-icon ${nodeMeta[selected.type].color}`}>
                  {(() => { const Icon = nodeMeta[selected.type].icon; return <Icon size={20} />; })()}
                </span>
                <span><strong>{nodeMeta[selected.type].label}</strong><small>Selected step</small></span>
              </div>
              <label>
                Step name
                <input value={selected.data.label} onChange={(event) => updateSelected({ label: event.target.value })} />
              </label>
              {selected.type === "aiClassification" ? (
                <>
                  <label>
                    Instructions
                    <textarea rows={5} value={selected.data.config.instructions ?? ""} onChange={(event) => updateSelected({ config: { instructions: event.target.value } })} />
                  </label>
                  <label>Model<input value="gpt-5.4-mini" disabled /></label>
                  <label>
                    Categories
                    <input
                      value={selected.data.config.categories?.join(", ") ?? ""}
                      onChange={(event) => updateSelected({ config: { categories: event.target.value.split(",").map((value) => value.trim()).filter(Boolean) } })}
                    />
                  </label>
                  <div className="fallback-box"><strong>Fallback behavior</strong><span>Route to Human approval or use deterministic keywords.</span></div>
                </>
              ) : null}
              {selected.type === "condition" ? (
                <>
                  <label>Context field<input value={selected.data.config.field ?? ""} onChange={(event) => updateSelected({ config: { field: event.target.value } })} /></label>
                  <label>Expected value<input value={String(selected.data.config.value ?? true)} onChange={(event) => updateSelected({ config: { value: event.target.value === "true" ? true : event.target.value } })} /></label>
                </>
              ) : null}
              {selected.type === "action" ? (
                <>
                  <label>
                    Mock integration
                    <select value={selected.data.config.integration ?? "slack"} onChange={(event) => updateSelected({ config: { integration: event.target.value as NodeConfig["integration"] } })}>
                      <option value="gmail">Gmail</option><option value="slack">Slack</option><option value="whatsapp">WhatsApp</option><option value="oracle">Oracle Fusion</option>
                    </select>
                  </label>
                  <label>Action<input value={selected.data.config.action ?? ""} onChange={(event) => updateSelected({ config: { action: event.target.value } })} /></label>
                </>
              ) : null}
            </>
          ) : <p className="muted">Select a node to edit its settings.</p>}
        </aside>
      </div>
    </div>
  );
}
