"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Brand } from "./brand";
import {
  Activity, Bell, BriefcaseBusiness, ChevronDown, Code2, LayoutDashboard,
  LogOut, Plus, Search, Settings, Sparkles, Users,
} from "lucide-react";

type UserProfile = {
  id: string;
  name: string;
  email: string;
  role: "STUDENT" | "RECRUITER" | "ADMIN";
};

export function AppShell({ children, title, subtitle }: { children: React.ReactNode; title: string; subtitle: string }) {
  const pathname = usePathname();
  const [user, setUser] = useState<UserProfile | null>(() => {
    if (typeof window !== "undefined") {
      try {
        const cached = sessionStorage.getItem("clashhire_cached_user");
        if (cached) return JSON.parse(cached);
      } catch {}
    }
    return null;
  });

  useEffect(() => {
    // Only fetch if not already loaded in this session, or perform background verification
    fetch("/api/auth/me")
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.data?.user) {
          setUser(data.data.user);
          try {
            sessionStorage.setItem("clashhire_cached_user", JSON.stringify(data.data.user));
          } catch {}
        }
      })
      .catch(() => {});
  }, []);

  async function handleLogout() {
    try {
      if (typeof window !== "undefined") {
        sessionStorage.removeItem("clashhire_cached_user");
      }
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      window.location.href = "/login";
    }
  }

  const initials = user?.name
    ? user.name
        .split(" ")
        .map((n) => n[0])
        .filter(Boolean)
        .join("")
        .slice(0, 2)
        .toUpperCase()
    : "CH";

  const roleLabel =
    user?.role === "ADMIN"
      ? "Admin account"
      : user?.role === "RECRUITER"
      ? "Recruiter account"
      : "Student account";

  const displayName = user?.name || "ClashHire User";

  const navGroups =
    user?.role === "RECRUITER"
      ? [
          {
            label: "Recruiter",
            items: [
              { href: "/recruiter", label: "Recruiter portal", icon: BriefcaseBusiness },
              { href: "/hiring", label: "Hiring board", icon: Users },
            ],
          },
        ]
      : [
          {
            label: "Workspace",
            items: [
              { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
              { href: "/interview", label: "AI Interviews", icon: Sparkles },
              { href: "/practice", label: "Coding practice", icon: Code2 },
              { href: "/coding-clash", label: "Coding Clash", icon: Code2 },
              { href: "/hiring", label: "Hiring board", icon: BriefcaseBusiness },
            ],
          },
          {
            label: "Portals",
            items: [
              ...(user?.role === "ADMIN"
                ? [
                    { href: "/recruiter", label: "Recruiter portal", icon: BriefcaseBusiness },
                    { href: "/admin", label: "Admin dashboard", icon: Settings },
                  ]
                : []),
            ],
          },
        ];

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="sidebar-top">
          <Brand />
          <button className="workspace-switch">
            <span className="workspace-avatar">{initials}</span>
            <span className="workspace-copy">
              <b>{displayName}</b>
              <small>{roleLabel}</small>
            </span>
            <ChevronDown size={15} />
          </button>
        </div>

        <div className="side-scroll">
          {navGroups.map((group) => {
            if (!group.items.length) return null;
            return (
              <div className="nav-group" key={group.label}>
                <div className="nav-group-label">{group.label}</div>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href;
                  return (
                    <Link
                      key={item.label}
                      href={item.href}
                      className={`side-link ${active ? "active" : ""}`}
                    >
                      <Icon size={17} />
                      <span>{item.label}</span>
                      {item.label === "Coding Clash" && <span className="side-new">NEW</span>}
                    </Link>
                  );
                })}
              </div>
            );
          })}
        </div>

        <div className="sidebar-bottom">
          <div className="upgrade-card">
            <span className="upgrade-icon"><Sparkles size={16} /></span>
            <b>Make every attempt count.</b>
            <p>Your next breakthrough is one practice session away.</p>
            <Link href="/interview">Explore AI coach <span>↗</span></Link>
          </div>
          <Link className="side-link" href="/dashboard">
            <Settings size={17} /> Settings
          </Link>
          <div className="profile-row">
            <div className="avatar avatar-purple">{initials}</div>
            <div className="profile-copy">
              <b>{displayName}</b>
              <small>{roleLabel}</small>
            </div>
            <button
              className="icon-button"
              onClick={handleLogout}
              title="Sign out of ClashHire"
              aria-label="Sign out"
            >
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </aside>

      <main className="app-main">
        <header className="app-topbar">
          <div className="breadcrumb">
            <span>Workspace</span>
            <span className="crumb-slash">/</span>
            <b>{title}</b>
          </div>
          <div className="topbar-actions">
            <button className="search-trigger">
              <Search size={15} />
              <span>Search anything...</span>
              <kbd>⌘ K</kbd>
            </button>
            <button className="icon-button notification-button" aria-label="Notifications">
              <Bell size={18} />
              <i />
            </button>
            <button
              className="icon-button"
              onClick={handleLogout}
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut size={16} />
            </button>
            <div className="avatar avatar-purple avatar-small">{initials}</div>
          </div>
        </header>

        <div className="page-content">
          <div className="page-heading">
            <div>
              <div className="eyebrow"><span className="status-dot" /> YOUR WORKSPACE</div>
              <h1>{title}</h1>
              <p>{subtitle}</p>
            </div>
            <Link href="/coding-clash" className="button button-dark">
              <Plus size={16} /> New clash
            </Link>
          </div>
          {children}
        </div>

        <footer className="app-footer">
          <span>© 2026 ClashHire</span>
          <span>Built for the next generation of talent <span className="footer-heart">✳</span></span>
          <span>Help centre ↗</span>
        </footer>
      </main>
    </div>
  );
}
