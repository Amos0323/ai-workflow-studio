import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/AppShell";
import { ApprovalPage } from "./features/approvals/ApprovalPage";
import { DashboardPage } from "./features/dashboard/DashboardPage";
import { RunHistoryPage } from "./features/runs/RunHistoryPage";
import { WorkflowBuilderPage } from "./features/workflows/WorkflowBuilderPage";
import { WorkflowsPage } from "./features/workflows/WorkflowsPage";

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<DashboardPage />} />
          <Route path="workflows" element={<WorkflowsPage />} />
          <Route path="workflows/:workflowId" element={<WorkflowBuilderPage />} />
          <Route path="runs" element={<RunHistoryPage />} />
          <Route path="runs/:runId" element={<RunHistoryPage />} />
          <Route path="approvals" element={<ApprovalPage />} />
          <Route path="approvals/:approvalId" element={<ApprovalPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
