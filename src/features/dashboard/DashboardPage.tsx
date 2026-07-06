import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock3,
  GitBranch,
  Play,
  Plus,
  ShieldCheck,
  XCircle
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { AsyncState } from "../../components/AsyncState";
import { StatusBadge } from "../../components/StatusBadge";
import { useApi } from "../../hooks/useApi";
import { api, formatTime, shortId } from "../../lib/api";
import type { DashboardData } from "../../shared/types";

export function DashboardPage() {
  const { data, loading, error, refresh } = useApi<DashboardData>("/api/dashboard");
  const navigate = useNavigate();

  async function run(workflowId: string, sampleInput: Record<string, unknown>) {
    const result = await api<{ runId: string; status: string }>(`/api/workflows/${workflowId}/run`, {
      method: "POST",
      body: JSON.stringify({ input: sampleInput })
    });
    if (result.status === "AWAITING_APPROVAL") navigate("/approvals");
    else navigate(`/runs/${result.runId}`);
    void refresh();
  }

  if (!data) return <AsyncState loading={loading} error={error} />;

  const metrics = [
    { label: "Total workflows", value: data.stats.totalWorkflows, icon: GitBranch, tone: "teal" },
    { label: "Successful runs", value: data.stats.successfulRuns, icon: CheckCircle2, tone: "success" },
    { label: "Failed runs", value: data.stats.failedRuns, icon: XCircle, tone: "coral" },
    { label: "Pending approvals", value: data.stats.pendingApprovals, icon: Clock3, tone: "amber" }
  ];

  return (
    <div className="page dashboard-page">
      <header className="page-header">
        <div>
          <h1>Good morning, Sello</h1>
          <p>Here’s what your automations handled while you were away.</p>
        </div>
        <Link className="button primary" to="/workflows">
          <Plus size={17} />
          New workflow
        </Link>
      </header>

      <section className="metric-rail" aria-label="Workflow metrics">
        {metrics.map(({ label, value, icon: Icon, tone }) => (
          <div className={`metric ${tone}`} key={label}>
            <Icon size={25} strokeWidth={1.6} />
            <span>
              <small>{label}</small>
              <strong>{value}</strong>
            </span>
          </div>
        ))}
      </section>

      <div className="dashboard-grid">
        <section>
          <div className="section-title">
            <h2>Active workflows</h2>
            <Link to="/workflows">View all <ArrowRight size={15} /></Link>
          </div>
          <div className="workflow-table" role="table">
            <div className="workflow-row header" role="row">
              <span>Workflow</span><span>Status</span><span>Last run</span><span>Success rate</span><span />
            </div>
            {data.workflows.map((workflow) => (
              <div className="workflow-row" role="row" key={workflow.id}>
                <Link className="workflow-name" to={`/workflows/${workflow.id}`}>
                  <span className="table-icon"><GitBranch size={18} /></span>
                  <span><strong>{workflow.name}</strong><small>{workflow.description}</small></span>
                </Link>
                <StatusBadge status={workflow.status} />
                <span className="muted">{formatTime(workflow.lastRun?.startedAt ?? null)}</span>
                <span className="rate"><strong>{workflow.successRate}%</strong><i><b style={{ width: `${workflow.successRate}%` }} /></i></span>
                <button className="button small ghost" onClick={() => void run(workflow.id, workflow.sampleInput)}>
                  <Play size={14} /> Run
                </button>
              </div>
            ))}
          </div>
        </section>

        <aside className="attention-panel">
          <div className="section-title">
            <h2>Needs your attention</h2>
            <Link to="/approvals">View queue <ArrowRight size={15} /></Link>
          </div>
          {data.pendingApprovals.length ? (
            data.pendingApprovals.map((approval) => (
              <Link to={`/approvals/${approval.id}`} className="approval-preview" key={approval.id}>
                <span className="approval-icon"><ShieldCheck size={21} /></span>
                <span>
                  <small>Human approval</small>
                  <strong>{approval.title}</strong>
                  <code>{shortId(approval.run.id)}</code>
                </span>
                <ArrowRight size={17} />
              </Link>
            ))
          ) : (
            <div className="empty-queue">
              <CheckCircle2 size={26} />
              <strong>All caught up</strong>
              <span>No items need your attention.</span>
            </div>
          )}
        </aside>
      </div>

      <section className="activity-section">
        <div className="section-title">
          <h2>Recent activity</h2>
          <Link to="/runs">Full history <ArrowRight size={15} /></Link>
        </div>
        <div className="activity-list">
          {data.recentRuns.map((run) => {
            const Icon = run.status === "SUCCEEDED" ? CheckCircle2 : run.status === "FAILED" ? AlertTriangle : Clock3;
            return (
              <Link to={`/runs/${run.id}`} className="activity-row" key={run.id}>
                <time>{formatTime(run.startedAt)}</time>
                <Icon size={18} />
                <strong>{run.workflow.name}</strong>
                <span>{run.fallbackUsed ? "Completed with fallback" : <StatusBadge status={run.status} />}</span>
                <code>{shortId(run.id)}</code>
                <ArrowRight size={15} />
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
