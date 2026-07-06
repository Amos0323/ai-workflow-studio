import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  CircleDot,
  Info,
  LoaderCircle,
  ShieldCheck,
  X
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AsyncState } from "../../components/AsyncState";
import { StatusBadge } from "../../components/StatusBadge";
import { useApi } from "../../hooks/useApi";
import { api, formatTime, shortId } from "../../lib/api";
import type { ApprovalDto } from "../../shared/types";

export function ApprovalPage() {
  const { approvalId } = useParams();
  const { data, loading, error, refresh } = useApi<ApprovalDto[]>("/api/approvals");
  const [note, setNote] = useState("");
  const [deciding, setDeciding] = useState<"APPROVED" | "REJECTED" | null>(null);
  const navigate = useNavigate();
  const approval = useMemo(
    () => data?.find((item) => item.id === approvalId) ?? data?.find((item) => item.status === "PENDING") ?? data?.[0],
    [approvalId, data]
  );

  async function decide(decision: "APPROVED" | "REJECTED") {
    if (!approval) return;
    setDeciding(decision);
    const result = await api<{ runId?: string; status: string }>(`/api/approvals/${approval.id}/decision`, {
      method: "POST",
      body: JSON.stringify({ decision, note: note || undefined })
    });
    setDeciding(null);
    await refresh();
    navigate(result.runId ? `/runs/${result.runId}` : "/runs");
  }

  if (!data) return <AsyncState loading={loading} error={error} />;
  if (!approval) {
    return (
      <div className="page centered-empty">
        <CheckCircle2 size={36} />
        <h1>Approval queue is clear</h1>
        <p>New workflow decisions will appear here.</p>
        <Link className="button primary" to="/">Return to overview</Link>
      </div>
    );
  }

  const recommendation = approval.recommendation;
  const request = (recommendation.request ?? {}) as Record<string, unknown>;

  return (
    <div className="approval-page">
      <header className="approval-header">
        <Link to="/" className="back-link"><ArrowLeft size={16} /> Approvals</Link>
        <h1>Review {approval.title}</h1>
        <div className="approval-meta">
          <StatusBadge status={approval.status} />
          <span>Run ID</span>
          <code>{shortId(approval.run.id)}</code>
        </div>
      </header>

      <div className="approval-columns">
        <section className="recommendation-panel">
          <h2>AI recommendation</h2>
          <div className="recommendation-summary">
            <span className="summary-icon"><ShieldCheck size={26} /></span>
            <div>
              <h3>{String(recommendation.summary ?? "Review the generated recommendation")}</h3>
              <dl>
                <div><dt>Confidence</dt><dd>{Math.round(Number(recommendation.confidence ?? 0) * 100)}%</dd></div>
                <div><dt>Category</dt><dd>{String(recommendation.category ?? "Other")}</dd></div>
                <div><dt>Priority</dt><dd>{String(recommendation.priority ?? "Normal")}</dd></div>
              </dl>
            </div>
          </div>
          <div className="reason">
            <h3>Reason</h3>
            <p>{String(recommendation.reason ?? "The workflow requested a human decision before continuing.")}</p>
          </div>
          <div className="request-details">
            <h3>Request details</h3>
            <dl>
              {Object.entries(request).slice(0, 6).map(([key, value]) => (
                <div key={key}><dt>{key.replace(/([A-Z])/g, " $1")}</dt><dd>{String(value)}</dd></div>
              ))}
            </dl>
          </div>
          <label className="decision-note">
            Decision note <span>(optional)</span>
            <textarea
              rows={4}
              maxLength={500}
              placeholder="Add any context about your decision…"
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
            <small>{note.length} / 500</small>
          </label>
        </section>

        <aside className="approval-timeline">
          <h2>Run timeline</h2>
          {approval.run.logs.map((log, index) => (
            <details key={log.id} className="approval-step">
              <summary>
                <span className={`step-marker ${log.status.toLowerCase()}`}>
                  {log.status === "WAITING_APPROVAL" ? <CircleDot size={15} /> : <Check size={15} />}
                </span>
                <span><strong>{index + 1}. {log.nodeName}</strong><small>{formatTime(log.createdAt)}</small></span>
                <StatusBadge status={log.status} />
                <ChevronDown size={15} />
              </summary>
              <div>{log.message}</div>
            </details>
          ))}
          <div className="fallback-callout">
            <Info size={20} />
            <span><strong>Fallback ready</strong>If the AI service is unavailable, this request remains in the approval queue.</span>
          </div>
        </aside>
      </div>

      {approval.status === "PENDING" ? (
        <footer className="approval-actions">
          <span>Your decision will resume this workflow.</span>
          <button className="button danger" onClick={() => void decide("REJECTED")} disabled={Boolean(deciding)}>
            {deciding === "REJECTED" ? <LoaderCircle className="spin" size={17} /> : <X size={17} />} Reject request
          </button>
          <button className="button primary" onClick={() => void decide("APPROVED")} disabled={Boolean(deciding)}>
            {deciding === "APPROVED" ? <LoaderCircle className="spin" size={17} /> : <Check size={17} />} Approve & continue
          </button>
        </footer>
      ) : null}
    </div>
  );
}
