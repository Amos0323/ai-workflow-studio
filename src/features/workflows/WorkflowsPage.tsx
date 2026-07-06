import { ArrowRight, GitBranch, Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { AsyncState } from "../../components/AsyncState";
import { useApi } from "../../hooks/useApi";
import type { WorkflowSummary } from "../../shared/types";

export function WorkflowsPage() {
  const { data, loading, error } = useApi<WorkflowSummary[]>("/api/workflows");
  if (!data) return <AsyncState loading={loading} error={error} />;
  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1>Workflows</h1>
          <p>Build and operate reusable business automations.</p>
        </div>
        <Link className="button primary" to={`/workflows/${data[0]?.id ?? ""}`}>
          <Plus size={17} /> Open builder
        </Link>
      </header>
      <div className="open-list">
        {data.map((workflow) => (
          <Link to={`/workflows/${workflow.id}`} className="open-list-row" key={workflow.id}>
            <span className="table-icon"><GitBranch size={19} /></span>
            <span className="grow">
              <strong>{workflow.name}</strong>
              <small>{workflow.description}</small>
            </span>
            <span className="status-badge status-active"><span />Active</span>
            <ArrowRight size={18} />
          </Link>
        ))}
      </div>
    </div>
  );
}
