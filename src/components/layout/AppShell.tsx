"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  BookOpen,
  Bot,
  Brain,
  Briefcase,
  ChevronDown,
  Cpu,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings,
  Wrench,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/http/client";
import { Avatar } from "@/components/ui/Avatar";
import { BrandMark } from "@/components/ui/BrandMark";
import { Dropdown, DropdownItem } from "@/components/ui/Dropdown";
import { Tooltip } from "@/components/ui/Tooltip";
import { WorkspaceUserProvider } from "./WorkspaceUserContext";
import type { PublicUser } from "@/types/auth";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Home", icon: LayoutDashboard },
  { href: "/agents", label: "Agents", icon: Bot },
  { href: "/llms", label: "Models", icon: Cpu },
  { href: "/tools", label: "Tools", icon: Wrench },
  { href: "/inbox", label: "Inbox", icon: Mail },
  { href: "/jobs", label: "Job Apply", icon: Briefcase },
  { href: "/memory", label: "Memory", icon: Brain },
  { href: "/skills", label: "Skills", icon: BookOpen },
  { href: "/executions", label: "Executions", icon: Activity },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({
  user,
  children,
}: {
  user: PublicUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  function renderNewAgentButton(isMobile = false) {
    const isCompact = collapsed && !isMobile;
    const btn = (
      <Link
        href="/agents?new=1"
        onClick={() => setMobileNavOpen(false)}
        className={`mb-4 flex items-center rounded-full border border-border bg-background text-xs font-medium text-foreground transition hover:border-brand-accent/60 hover:bg-surface-muted ${
          isCompact ? "h-9 w-9 justify-center px-0" : "h-9 justify-between px-3.5"
        }`}
      >
        <span className="inline-flex items-center gap-2">
          <Plus className="h-3.5 w-3.5 text-brand-accent" />
          {!isCompact ? <span>New Agent</span> : null}
        </span>
        {!isCompact ? (
          <span className="rounded border border-border px-1.5 py-0.5 font-mono text-[10px] text-muted">
            N
          </span>
        ) : null}
      </Link>
    );

    return isCompact ? <Tooltip label="New Agent">{btn}</Tooltip> : btn;
  }

  function renderNavLinks(isMobile = false) {
    const isCompact = collapsed && !isMobile;
    return (
      <nav aria-label="Workspace navigation" className="space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            pathname === item.href || pathname.startsWith(`${item.href}/`);

          const linkEl = (
            <Link
              href={item.href}
              onClick={() => setMobileNavOpen(false)}
              aria-current={active ? "page" : undefined}
              className={`flex h-9 items-center rounded-lg text-[13px] font-medium transition ${
                isCompact ? "w-9 justify-center px-0" : "gap-2.5 px-2.5"
              } ${
                active
                  ? "bg-surface-muted text-foreground"
                  : "text-muted hover:bg-surface-muted/60 hover:text-foreground"
              }`}
            >
              <Icon
                strokeWidth={1.75}
                className={`h-4 w-4 shrink-0 ${
                  active ? "text-brand-accent" : "text-muted"
                }`}
              />
              {!isCompact ? <span className="truncate">{item.label}</span> : null}
            </Link>
          );

          return (
            <div key={item.href}>
              {isCompact ? (
                <Tooltip label={item.label}>{linkEl}</Tooltip>
              ) : (
                linkEl
              )}
            </div>
          );
        })}
      </nav>
    );
  }

  function renderProfileFooter(isMobile = false) {
    const isCompact = collapsed && !isMobile;
    return (
      <div className="border-t border-border pt-3">
        <Dropdown
          align="left"
          menuLabel="User profile menu"
          trigger={
            <button
              type="button"
              aria-label="Open profile menu"
              className={`flex w-full items-center rounded-full p-1.5 text-left transition hover:bg-surface-muted ${
                isCompact ? "justify-center" : "justify-between gap-2"
              }`}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <Avatar name={user.name} src={user.avatarUrl} size="sm" />
                {!isCompact ? (
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-foreground">
                      {user.name}
                    </p>
                    <p className="truncate text-[11px] text-muted">{user.email}</p>
                  </div>
                ) : null}
              </div>
              {!isCompact ? (
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted" />
              ) : null}
            </button>
          }
        >
          {(close) => (
            <>
              <div className="border-b border-border px-2.5 py-2">
                <p className="truncate text-xs font-semibold text-foreground">
                  {user.name}
                </p>
                <p className="truncate text-[11px] text-muted">{user.email}</p>
              </div>
              <DropdownItem
                onClick={() => {
                  close();
                  setMobileNavOpen(false);
                  router.push("/settings");
                }}
              >
                <Settings className="h-3.5 w-3.5 text-muted" />
                Settings
              </DropdownItem>
              <DropdownItem
                danger
                onClick={() => {
                  close();
                  void handleSignOut();
                }}
              >
                <LogOut className="h-3.5 w-3.5" />
                {signingOut ? "Signing out…" : "Log out"}
              </DropdownItem>
            </>
          )}
        </Dropdown>
      </div>
    );
  }

  return (
    <WorkspaceUserProvider user={user}>
      <div className="flex min-h-screen flex-col bg-background md:flex-row">
        {/* Mobile Header */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-rail/95 px-4 py-3 backdrop-blur md:hidden">
          <Link
            href="/dashboard"
            className="flex items-center gap-2 text-sm font-medium tracking-tight"
          >
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-background text-brand-accent">
              <BrandMark className="h-4 w-4" />
            </span>
            <span>agentra</span>
          </Link>
          <button
            type="button"
            onClick={() => setMobileNavOpen((prev) => !prev)}
            aria-expanded={mobileNavOpen}
            aria-label={mobileNavOpen ? "Close navigation menu" : "Open navigation menu"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-background"
          >
            {mobileNavOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </header>

        {/* Mobile Drawer */}
        {mobileNavOpen ? (
          <div className="fixed inset-0 z-40 flex md:hidden">
            <div
              onClick={() => setMobileNavOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            />
            <aside className="relative z-50 flex w-64 max-w-[80vw] flex-col justify-between border-r border-border bg-rail p-4">
              <div>
                <div className="mb-4 flex items-center justify-between">
                  <Link
                    href="/dashboard"
                    onClick={() => setMobileNavOpen(false)}
                    className="flex items-center gap-2 text-sm font-medium tracking-tight"
                  >
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-background text-brand-accent">
                      <BrandMark className="h-4 w-4" />
                    </span>
                    <span>agentra</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => setMobileNavOpen(false)}
                    aria-label="Close navigation menu"
                    className="rounded-full p-1 text-muted hover:text-foreground"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                {renderNewAgentButton(true)}
                {renderNavLinks(true)}
              </div>
              {renderProfileFooter(true)}
            </aside>
          </div>
        ) : null}

        {/* Desktop Collapsible Perplexity Rail */}
        <aside
          className={`hidden shrink-0 border-r border-border bg-rail transition-[width] duration-200 md:block ${
            collapsed ? "w-16" : "w-56"
          }`}
        >
          <div className="sticky top-0 flex h-screen flex-col justify-between p-3">
            <div>
              <div
                className={`mb-4 flex items-center ${
                  collapsed ? "flex-col gap-2" : "justify-between px-1"
                }`}
              >
                <Link
                  href="/dashboard"
                  className="flex items-center gap-2 text-[15px] font-medium tracking-tight text-foreground"
                >
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-brand-accent">
                    <BrandMark className="h-4 w-4" />
                  </span>
                  {!collapsed ? <span>agentra</span> : null}
                </Link>
                <button
                  type="button"
                  onClick={() => setCollapsed((prev) => !prev)}
                  aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                  title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full text-muted transition hover:bg-surface-muted hover:text-foreground"
                >
                  {collapsed ? (
                    <PanelLeftOpen className="h-4 w-4" />
                  ) : (
                    <PanelLeftClose className="h-4 w-4" />
                  )}
                </button>
              </div>
              {renderNewAgentButton(false)}
              {renderNavLinks(false)}
            </div>
            {renderProfileFooter(false)}
          </div>
        </aside>

        {/* Quiet Editorial Focus Canvas */}
        <div className="flex min-w-0 flex-1 flex-col bg-background">
          <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-7 sm:px-8 sm:py-9">
            {children}
          </main>
        </div>
      </div>
    </WorkspaceUserProvider>
  );
}
