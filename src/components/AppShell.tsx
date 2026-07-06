import {
  CheckSquare2,
  ChevronsUpDown,
  History,
  LayoutDashboard,
  Menu,
  Monitor,
  Workflow,
  X
} from "lucide-react";
import { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { Logo } from "./Logo";

const nav = [
  { to: "/", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/workflows", label: "Workflows", icon: Workflow },
  { to: "/runs", label: "Run history", icon: History },
  { to: "/approvals", label: "Approvals", icon: CheckSquare2 }
];

export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  return (
    <div className="app-shell">
      <button className="mobile-menu" onClick={() => setMobileOpen((value) => !value)} aria-label="Toggle navigation">
        {mobileOpen ? <X size={20} /> : <Menu size={20} />}
      </button>
      <aside className={mobileOpen ? "sidebar open" : "sidebar"}>
        <Logo />
        <nav aria-label="Primary navigation">
          {nav.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}
            >
              <Icon size={20} strokeWidth={1.75} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <button className="workspace-switcher">
          <Monitor size={19} strokeWidth={1.7} />
          <span>
            <strong>Local workspace</strong>
            <small>Portfolio demo</small>
          </span>
          <ChevronsUpDown size={15} />
        </button>
      </aside>
      <main className="main-content">
        <Outlet />
      </main>
    </div>
  );
}
