const labelMap: Record<string, string> = {
  SUCCEEDED: "Succeeded",
  FAILED: "Failed",
  RUNNING: "Running",
  AWAITING_APPROVAL: "Awaiting approval",
  PENDING: "Pending",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  ACTIVE: "Active",
  COMPLETED: "Completed",
  WAITING_APPROVAL: "Awaiting decision"
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`status-badge status-${status.toLowerCase()}`}>
      <span aria-hidden="true" />
      {labelMap[status] ?? status}
    </span>
  );
}
