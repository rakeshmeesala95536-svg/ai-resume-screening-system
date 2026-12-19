import React from "react";
import {
  Briefcase,
  FileText,
  LayoutDashboard,
  LogOut,
  Sparkles,
  Target,
  Users,
} from "lucide-react";
import type { User } from "../types/api";

export type AppRoute =
  | "dashboard"
  | "screening"
  | "candidates"
  | "resumes"
  | "jobs";

interface LayoutProps {
  user: User;
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  onLogout: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  id: AppRoute;
  label: string;
  icon: React.ComponentType<{ size?: number }>;
}> = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "screening", label: "Screening & Ranking", icon: Target },
  { id: "candidates", label: "Candidates", icon: Users },
  { id: "resumes", label: "Resume Upload", icon: FileText },
  { id: "jobs", label: "Job Descriptions", icon: Briefcase },
];

export const Layout: React.FC<LayoutProps> = ({
  user,
  activeRoute,
  onNavigate,
  onLogout,
  children,
}) => {
  const initials = user.full_name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-logo">
          <div className="auth-brand-icon" style={{ width: 36, height: 36 }}>
            <Sparkles size={18} />
          </div>
          <div>
            <div className="sidebar-logo-title">TalentMatch AI</div>
            <div className="sidebar-logo-sub">Resume Screening Suite</div>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-item ${activeRoute === item.id ? "active" : ""}`}
                onClick={() => onNavigate(item.id)}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="user-chip">
            <div className="user-avatar">{initials || "U"}</div>
            <div className="user-meta">
              <div className="user-name">{user.full_name}</div>
              <div className="user-email">{user.email}</div>
            </div>
          </div>
          <button
            type="button"
            className="nav-item"
            onClick={onLogout}
            style={{ color: "#fca5a5" }}
          >
            <LogOut size={17} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <main className="main-area">{children}</main>
    </div>
  );
};
