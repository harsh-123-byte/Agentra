"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronRight, LogOut, Settings } from "lucide-react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/http/client";
import { Avatar } from "./Avatar";
import { Dropdown, DropdownItem } from "./Dropdown";
import { useWorkspaceUser } from "@/components/layout/WorkspaceUserContext";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export function PageHeader({
  title,
  description,
  breadcrumbs,
  action,
}: {
  title: string;
  description?: string;
  breadcrumbs?: BreadcrumbItem[];
  action?: ReactNode;
}) {
  const router = useRouter();
  const user = useWorkspaceUser();

  async function handleLogout() {
    await apiFetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="mb-6 flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
      <div className="min-w-0">
        {breadcrumbs && breadcrumbs.length > 0 ? (
          <nav aria-label="Breadcrumb" className="mb-1.5 flex items-center gap-1 text-xs text-muted">
            {breadcrumbs.map((crumb, idx) => (
              <span key={crumb.label} className="inline-flex items-center gap-1">
                {idx > 0 ? <ChevronRight className="h-3 w-3" /> : null}
                {crumb.href ? (
                  <Link href={crumb.href} className="hover:text-foreground">
                    {crumb.label}
                  </Link>
                ) : (
                  <span className="text-foreground/90">{crumb.label}</span>
                )}
              </span>
            ))}
          </nav>
        ) : null}
        <h1 className="font-serif text-2xl font-normal tracking-tight text-foreground sm:text-[28px]">
          {title}
        </h1>
        {description ? (
          <p className="mt-1 text-sm text-muted">{description}</p>
        ) : null}
      </div>

      <div className="flex items-center gap-2.5">
        {action}
        {user ? (
          <Dropdown
            menuLabel="Account menu"
            trigger={
              <button
                type="button"
                aria-label="Open account menu"
                className="hidden sm:inline-flex items-center gap-2 rounded-full border border-border bg-surface px-2.5 py-1 text-xs font-medium text-foreground transition hover:bg-surface-muted"
              >
                <Avatar name={user.name} src={user.avatarUrl} size="sm" />
                <span className="max-w-28 truncate">{user.name}</span>
              </button>
            }
          >
            {(close) => (
              <>
                <div className="border-b border-border px-2.5 py-2">
                  <p className="truncate text-xs font-semibold">{user.name}</p>
                  <p className="truncate text-[11px] text-muted">{user.email}</p>
                </div>
                <DropdownItem
                  onClick={() => {
                    close();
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
                    void handleLogout();
                  }}
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out
                </DropdownItem>
              </>
            )}
          </Dropdown>
        ) : null}
      </div>
    </header>
  );
}
