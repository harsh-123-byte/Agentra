"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BookOpen,
  Bot,
  Brain,
  Cpu,
  Play,
  Plus,
  Wrench,
} from "lucide-react";
import { apiFetch } from "@/lib/http/client";
import { useWorkspaceUser } from "@/components/layout/WorkspaceUserContext";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { DataTable } from "@/components/ui/Table";
import type { DashboardSummaryDTO } from "@/types/api";

export default function DashboardPage() {
  const user = useWorkspaceUser();
  const [summary, setSummary] = useState<DashboardSummaryDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiFetch<DashboardSummaryDTO>("/api/dashboard")
      .then((data) => {
        if (active) setSummary(data);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Failed to load workspace overview."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const firstName = user?.name.split(" ")[0] ?? "Operator";

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome back, ${firstName}`}
        description="Monitor your AI agents, configured LLM providers, connected tools, and recent execution activity."
        action={
          <Link href="/agents?new=1">
            <Button size="md">
              <Plus className="h-4 w-4" />
              Create New Agent
            </Button>
          </Link>
        }
      />

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300"
        >
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <Skeleton className="h-64" />
            <Skeleton className="h-64" />
          </div>
        </div>
      ) : summary ? (
        <>
          {!summary.readiness.mongodbConfigured ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
              <span>
                <strong>Local Workspace Mode:</strong>{" "}
                <code className="font-mono">MONGODB_URI</code> is not set in{" "}
                <code className="font-mono">.env.local</code>. Data is persisted in memory
                for this session.
              </span>
              <Link href="/settings" className="font-medium underline">
                View integration status
              </Link>
            </div>
          ) : null}

          {/* Statistics */}
          <section aria-label="Workspace statistics" className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
            {[
              {
                label: "Total Agents",
                value: summary.stats.totalAgents,
                icon: Bot,
                href: "/agents",
              },
              {
                label: "Active Agents",
                value: summary.stats.activeAgents,
                icon: Bot,
                href: "/agents",
              },
              {
                label: "Configured LLMs",
                value: summary.stats.configuredLlms,
                icon: Cpu,
                href: "/llms",
              },
              {
                label: "Connected Tools",
                value: summary.stats.connectedTools,
                icon: Wrench,
                href: "/tools",
              },
              {
                label: "Total Executions",
                value: summary.stats.totalExecutions,
                icon: Activity,
                href: "/executions",
              },
            ].map((stat) => {
              const Icon = stat.icon;
              return (
                <Link
                  key={stat.label}
                  href={stat.href}
                  className="rounded-xl border border-border bg-surface p-4 transition hover:border-zinc-600"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-muted">{stat.label}</span>
                    <Icon className="h-4 w-4 text-muted" />
                  </div>
                  <p className="mt-2.5 text-2xl font-semibold tabular-nums">
                    {stat.value}
                  </p>
                </Link>
              );
            })}
          </section>

          {/* Onboarding Empty State when no agents exist */}
          {summary.stats.totalAgents === 0 ? (
            <EmptyState
              icon={Bot}
              title="Create your first AI agent"
              description="Agents combine an LLM configuration, system instructions, persistent memories, Markdown skills, and read-only tools like Gmail."
              action={
                <>
                  <Link href="/agents?new=1">
                    <Button>
                      <Plus className="h-4 w-4" />
                      Create your first agent
                    </Button>
                  </Link>
                  <Link href="/llms">
                    <Button variant="outline">Add LLM configuration</Button>
                  </Link>
                </>
              }
            />
          ) : null}

          {/* Quick Actions */}
          <Card>
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
              <CardDescription>
                Jump directly into creating agents, connecting providers, or building reusable context.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
              {[
                { label: "Create Agent", href: "/agents?new=1", icon: Bot },
                { label: "Add LLM", href: "/llms?new=1", icon: Cpu },
                { label: "Connect Gmail", href: "/tools", icon: Wrench },
                { label: "Create Memory", href: "/memory?new=1", icon: Brain },
                { label: "Create Skill", href: "/skills?new=1", icon: BookOpen },
              ].map((qa) => {
                const Icon = qa.icon;
                return (
                  <Link
                    key={qa.label}
                    href={qa.href}
                    className="flex items-center justify-between rounded-lg border border-border bg-background px-3.5 py-2.5 text-xs font-medium text-foreground transition hover:bg-surface-muted"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Icon className="h-3.5 w-3.5 text-indigo-400" />
                      {qa.label}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-muted" />
                  </Link>
                );
              })}
            </CardContent>
          </Card>

          {/* Recent Agents & Recent Executions */}
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">Recent Agents</h2>
                <Link
                  href="/agents"
                  className="text-xs font-medium text-indigo-400 hover:underline"
                >
                  View all
                </Link>
              </div>
              {summary.recentAgents.length === 0 ? (
                <EmptyState
                  icon={Bot}
                  title="No agents created yet"
                  description="Your created agents will appear here with quick launch actions."
                />
              ) : (
                <DataTable
                  caption="Recent agents"
                  headers={["Agent", "LLM", "Status", "Updated", "Actions"]}
                >
                  {summary.recentAgents.map((agent) => (
                    <tr key={agent.id} className="hover:bg-surface-muted/40">
                      <td className="px-4 py-3">
                        <Link
                          href={`/agents/${agent.id}`}
                          className="font-medium text-foreground hover:text-indigo-400"
                        >
                          {agent.name}
                        </Link>
                        <p className="max-w-44 truncate text-xs text-muted">
                          {agent.description}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted whitespace-nowrap">
                        {agent.provider === "gemini" ? "Gemini" : "OpenAI"} ·{" "}
                        <span className="font-mono">{agent.modelName}</span>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={agent.isActive ? "emerald" : "neutral"}>
                          {agent.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted whitespace-nowrap">
                        {new Date(agent.updatedAt).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3">
                        <Link href={`/agents/${agent.id}/playground`}>
                          <Button size="sm" variant="secondary">
                            <Play className="h-3 w-3" />
                            Run
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </DataTable>
              )}
            </section>

            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">Recent Executions</h2>
                <Link
                  href="/executions"
                  className="text-xs font-medium text-indigo-400 hover:underline"
                >
                  View all
                </Link>
              </div>
              {summary.recentExecutions.length === 0 ? (
                <EmptyState
                  icon={Activity}
                  title="No executions yet"
                  description="Run an agent in the Playground to inspect real execution traces and durations."
                />
              ) : (
                <DataTable
                  caption="Recent executions"
                  headers={["Agent", "Instruction", "Status", "Duration", "Date", "Action"]}
                >
                  {summary.recentExecutions.map((exec) => (
                    <tr key={exec.id} className="hover:bg-surface-muted/40">
                      <td className="px-4 py-3 text-xs font-medium whitespace-nowrap">
                        {exec.agentName}
                      </td>
                      <td className="max-w-44 truncate px-4 py-3 text-xs text-muted">
                        {exec.instruction}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          tone={
                            exec.status === "success"
                              ? "emerald"
                              : exec.status === "failed"
                                ? "rose"
                                : "amber"
                          }
                        >
                          {exec.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted tabular-nums whitespace-nowrap">
                        {exec.durationMs}ms
                      </td>
                      <td className="px-4 py-3 text-xs text-muted whitespace-nowrap">
                        {new Date(exec.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3">
                        <Link href={`/executions/${exec.id}`}>
                          <Button size="sm" variant="ghost">
                            Details
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </DataTable>
              )}
            </section>
          </div>
        </>
      ) : null}
    </div>
  );
}
