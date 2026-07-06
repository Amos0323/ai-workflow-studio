export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="logo" aria-label="Relay AI Workflow Studio">
      <svg viewBox="0 0 38 38" aria-hidden="true">
        <path d="M8 19h9M21 10l8-5M21 28l8 5" />
        <circle cx="7" cy="19" r="4" />
        <circle cx="20" cy="9" r="4" />
        <circle cx="20" cy="29" r="4" />
        <circle cx="31" cy="4" r="3" />
        <circle cx="31" cy="34" r="3" />
      </svg>
      {compact ? null : (
        <span>
          <strong>Relay</strong>
          <small>AI Workflow Studio</small>
        </span>
      )}
    </div>
  );
}
