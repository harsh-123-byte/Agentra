"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Bot,
  Brain,
  Briefcase,
  Cpu,
  Mail,
  Play,
  Plus,
  Wrench,
} from "lucide-react";
import { apiFetch } from "@/lib/http/client";
import { useWorkspaceUser } from "@/components/layout/WorkspaceUserContext";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { DataTable } from "@/components/ui/Table";
import type { DashboardSummaryDTO } from "@/types/api";

export default function DashboardPage() {
  const router = useRouter();
  const user = useWorkspaceUser();
  const [summary, setSummary] = useState<DashboardSummaryDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [quickPrompt, setQuickPrompt] = useState("");
  const [selectedAgentId, setSelectedAgentId] = useState("");

  useEffect(() => {
    let active = true;
    apiFetch<DashboardSummaryDTO>("/api/dashboard")
      .then((data) => {
        if (!active) return;
        setSummary(data);
        if (data.recentAgents[0]) {
          setSelectedAgentId((prev) => prev || data.recentAgents[0].id);
        }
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

  function handleQuickRun(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const targetId = selectedAgentId || summary?.recentAgents[0]?.id;
    if (!targetId) {
      router.push("/agents?new=1");
      return;
    }
    const query = quickPrompt.trim();
    router.push(
      query
        ? `/agents/${targetId}/playground?q=${encodeURIComponent(query)}`
        : `/agents/${targetId}/playground`
    );
  }

  const firstName = user?.name.split(" ")[0] ?? "Operator";

  return (
    <div className="space-y-8">
      <PageHeader
        title={`Good to see you, ${firstName}`}
        description="Command center for your AI agents, models, Gmail workflows, and execution logs."
        action={
          <Link href="/agents?new=1">
            <Button size="md">
              <Plus className="h-4 w-4" />
              New Agent
            </Button>
          </Link>
        }
      />

      {error ? (
        <div
          role="alert"
          className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-500 dark:text-rose-300"
        >
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="space-y-6">
          <Skeleton className="h-28" />
          <Skeleton className="h-20" />
          <div className="grid gap-6 lg:grid-cols-2">
            <Skeleton className="h-64" />
            <Skeleton className="h-64" />
          </div>
        </div>
      ) : summary ? (
        <>
          {!summary.readiness.mongodbConfigured ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-700 dark:text-amber-200">
              <span>
                <strong>Local Workspace Mode:</strong>{" "}
                <code className="font-mono">MONGODB_URI</code> is not set in{" "}
                <code className="font-mono">.env.local</code>. Data is stored in memory for
                this session.
              </span>
              <Link href="/settings" className="font-medium underline">
                View integration status
              </Link>
            </div>
          ) : null}

          {/* Perplexity-Style Quick Launch Prompt Bar */}
          <form
            onSubmit={handleQuickRun}
            className="rounded-2xl border border-border bg-surface p-4 transition focus-within:border-brand-accent/70"
          >
            <label htmlFor="dashboard-quick-prompt" className="sr-only">
              Run an instruction with an agent
            </label>
            <input
              id="dashboard-quick-prompt"
              type="text"
              value={quickPrompt}
              onChange={(e) => setQuickPrompt(e.target.value)}
              placeholder={
                summary.recentAgents.length > 0
                  ? "Give an instruction to an agent (e.g., Summarize my unread emails and deadlines)…"
                  : "Create your first agent to start running instructions…"
              }
              className="w-full bg-transparent text-sm text-foreground placeholder:text-muted/70 focus:outline-none"
            />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-3">
              <div className="flex flex-wrap items-center gap-2">
                {summary.recentAgents.length > 0 ? (
                  <select
                    aria-label="Select agent"
                    value={selectedAgentId}
                    onChange={(e) => setSelectedAgentId(e.target.value)}
                    className="h-7 rounded-full border border-border bg-background px-3 text-xs text-foreground"
                  >
                    {summary.recentAgents.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({a.modelName})
                      </option>
                    ))}
                  </select>
                ) : null}

                {[
                  { label: "Inbox", href: "/inbox", icon: Mail },
                  { label: "Job Auto-Apply", href: "/jobs", icon: Briefcase },
                  { label: "Models", href: "/llms", icon: Cpu },
                  { label: "Tools", href: "/tools", icon: Wrench },
                  { label: "Memory", href: "/memory", icon: Brain },
                  { label: "Skills", href: "/skills", icon: BookOpen },
                ].map((chip) => {
                  const Icon = chip.icon;
                  return (
                    <Link
                      key={chip.label}
                      href={chip.href}
                      className="inline-flex h-7 items-center gap-1.5 rounded-full border border-border bg-background px-3 text-xs text-muted transition hover:border-brand-accent/50 hover:text-foreground"
                    >
                      <Icon className="h-3 w-3 text-brand-accent" />
                      {chip.label}
                    </Link>
                  );
                })}
              </div>

              <button
                type="submit"
                aria-label="Launch agent playground"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-brand text-white transition hover:brightness-110"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
            </div>
          </form>

          {/* Hairline-Divided Telemetry Strip */}
          <section
            aria-label="Workspace statistics"
            className="grid divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-5 lg:divide-x"
          >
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
                label: "Executions",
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
                  className="p-4 transition hover:bg-surface-muted/50"
                >
                  <div className="flex items-center justify-between text-xs text-muted">
                    <span>{stat.label}</span>
                    <Icon className="h-3.5 w-3.5 text-brand-accent" />
                  </div>
                  <p className="mt-2 font-serif text-2xl font-normal tabular-nums text-foreground">
                    {stat.value}
                  </p>
                </Link>
              );
            })}
          </section>

          {summary.stats.totalAgents === 0 ? (
            <EmptyState
              icon={Bot}
              title="Create your first AI agent"
              description="Agents combine an LLM configuration, system instructions, persistent memories, Markdown skills, and Gmail tools."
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

          {/* Recent Agents & Recent Executions */}
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">Recent Agents</h2>
                <Link
                  href="/agents"
                  className="inline-flex items-center gap-1 text-xs font-medium text-brand-accent hover:underline"
                >
                  View all <ArrowRight className="h-3 w-3" />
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
                  headers={["Agent", "Model", "Status", "Updated", "Run"]}
                >
                  {summary.recentAgents.map((agent) => (
                    <tr key={agent.id} className="hover:bg-surface-muted/40">
                      <td className="px-4 py-3">
                        <Link
                          href={`/agents/${agent.id}`}
                          className="font-medium text-foreground hover:text-brand-accent"
                        >
                          {agent.name}
                        </Link>
                        <p className="max-w-44 truncate text-xs text-muted">
                          {agent.description}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted whitespace-nowrap">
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
                            Open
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
                  className="inline-flex items-center gap-1 text-xs font-medium text-brand-accent hover:underline"
                >
                  View all <ArrowRight className="h-3 w-3" />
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
                  headers={["Agent", "Instruction", "Status", "Duration", "Date", "Log"]}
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
                            Inspect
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
