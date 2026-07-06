import { AlertTriangle, ArrowRight, CheckCircle2, ChevronDown, Clock3, RotateCcw } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { AsyncState } from "../../components/AsyncState";
import { StatusBadge } from "../../components/StatusBadge";
import { useApi } from "../../hooks/useApi";
import { formatTime, shortId } from "../../lib/api";
import type { RunSummary, StepLogDto } from "../../shared/types";

type RunDetail = RunSummary & {
  input: Record<string, unknown>;
  output: unknown;
  logs: StepLogDto[];
};

function RunDetailPanel({ runId }: { runId: string }) {
  const { data, loading, error } = useApi<RunDetail>(`/api/runs/${runId}`);
  if (!data) return <AsyncState loading={loading} error={error} />;
  return (
    <section className="run-detail">
      <header>
        <div><code>{shortId(data.id)}</code><h2>{data.workflow.name}</h2></div>
        <StatusBadge status={data.status} />
      </header>
      {data.fallbackUsed ? (
        <div className="info-callout"><RotateCcw size={18} /><span><strong>Fallback used</strong>The deterministic classifier kept this run moving when the AI service was unavailable.</span></div>
      ) : null}
      <div className="timeline">
        {data.logs.map((log, index) => (
          <details className="timeline-item" key={log.id}>
            <summary>
              <span className={`timeline-dot ${log.status.toLowerCase()}`}>
                {log.status === "FAILED" ? <AlertTriangle size={14} /> : log.status === "WAITING_APPROVAL" ? <Clock3 size={14} /> : <CheckCircle2 size={14} />}
              </span>
              <span><small>Step {index + 1} · {log.nodeType}</small><strong>{log.nodeName}</strong><em>{log.message}</em></span>
              <time>{log.durationMs ? `${log.durationMs} ms` : formatTime(log.createdAt)}</time>
              <ChevronDown size={16} />
            </summary>
            <pre>{JSON.stringify({ input: log.input, output: log.output, error: log.error }, null, 2)}</pre>
          </details>
        ))}
      </div>
    </section>
  );
}

export function RunHistoryPage() {
  const { runId } = useParams();
  const { data, loading, error } = useApi<RunSummary[]>("/api/runs");
  if (!data) return <AsyncState loading={loading} error={error} />;
  return (
    <div className="page">
      <header className="page-header"><div><h1>Run history</h1><p>Every step, decision, fallback, and integration result in one audit trail.</p></div></header>
      <div className="runs-layout">
        <div className="run-list">
          {data.map((run) => (
            <Link className={run.id === runId ? "run-row selected" : "run-row"} to={`/runs/${run.id}`} key={run.id}>
              <span><strong>{run.workflow.name}</strong><code>{shortId(run.id)}</code></span>
              {run.fallbackUsed ? <span className="fallback-label">Fallback</span> : <StatusBadge status={run.status} />}
              <time>{formatTime(run.startedAt)}</time>
              <ArrowRight size={16} />
            </Link>
          ))}
        </div>
        {runId ? <RunDetailPanel runId={runId} /> : (
          <div className="select-prompt"><Clock3 size={28} /><strong>Select a run</strong><span>Inspect step-by-step execution logs.</span></div>
        )}
      </div>
    </div>
  );
}
