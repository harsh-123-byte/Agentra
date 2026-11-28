"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Activity, CheckCircle2, XCircle } from "lucide-react";
import { apiFetch } from "@/lib/http/client";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Select } from "@/components/ui/FormControls";
import { PageHeader } from "@/components/ui/PageHeader";
import { SearchBar } from "@/components/ui/SearchBar";
import { PageCardsSkeleton } from "@/components/ui/Skeleton";
import { DataTable } from "@/components/ui/Table";
import type { AgentDTO, ExecutionDTO } from "@/types/agent";

export function ExecutionsClient() {
  const [executions, setExecutions] = useState<ExecutionDTO[]>([]);
  const [agents, setAgents] = useState<AgentDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [agentFilter, setAgentFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest");

  useEffect(() => {
    let active = true;
    Promise.all([
      apiFetch<{ executions: ExecutionDTO[] }>("/api/executions"),
      apiFetch<{ agents: AgentDTO[] }>("/api/agents"),
    ])
      .then(([execRes, agentRes]) => {
        if (!active) return;
        setExecutions(execRes.executions);
        setAgents(agentRes.agents);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Failed to load executions."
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

  const stats = useMemo(() => {
    return {
      total: executions.length,
      success: executions.filter((e) => e.status === "success").length,
      failed: executions.filter((e) => e.status === "failed").length,
    };
  }, [executions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = executions.filter((exec) => {
      if (agentFilter !== "all" && exec.agentId !== agentFilter) return false;
      if (statusFilter !== "all" && exec.status !== statusFilter) return false;
      if (!q) return true;
      return (
        exec.agentName.toLowerCase().includes(q) ||
        exec.instruction.toLowerCase().includes(q) ||
        exec.modelName.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      const diff = new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      return sortOrder === "newest" ? diff : -diff;
    });
  }, [executions, search, agentFilter, statusFilter, sortOrder]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Executions"
        description="Inspect full execution logs, tool calls, latencies, and errors across every agent run."
      />

      {/* Summary Stats */}
      <div className="grid gap-3.5 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-surface p-4">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>Total Executions</span>
            <Activity className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums">{stats.total}</p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>Successful Executions</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums">{stats.success}</p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>Failed Executions</span>
            <XCircle className="h-4 w-4 text-rose-400" />
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums">{stats.failed}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search by agent, instruction, or model…"
          ariaLabel="Search executions"
          className="min-w-56 flex-1"
        />
        <div className="w-44">
          <Select
            aria-label="Filter by agent"
            value={agentFilter}
            onChange={(e) => setAgentFilter(e.target.value)}
          >
            <option value="all">All agents</option>
            {agents.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Select>
        </div>
        <div className="w-36">
          <Select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="success">Success</option>
            <option value="failed">Failed</option>
          </Select>
        </div>
        <div className="w-36">
          <Select
            aria-label="Sort by date"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as "newest" | "oldest")}
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
          </Select>
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300"
        >
          {error}
        </div>
      ) : null}

      {loading ? (
        <PageCardsSkeleton count={3} />
      ) : executions.length === 0 ? (
        <EmptyState
          icon={Activity}
          title="No execution history yet"
          description="Run an agent from the Playground to record real execution traces, tool calls, and durations."
          action={
            <Link href="/agents">
              <Button>Go to Agents</Button>
            </Link>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Activity}
          title="No matching executions"
          description="Try resetting your filters."
          action={
            <Button
              variant="outline"
              onClick={() => {
                setSearch("");
                setAgentFilter("all");
                setStatusFilter("all");
              }}
            >
              Reset filters
            </Button>
          }
        />
      ) : (
        <DataTable
          caption="Execution history"
          headers={["Agent", "User Input", "Status", "Duration", "Date", "Action"]}
        >
          {filtered.map((exec) => (
            <tr key={exec.id} className="hover:bg-surface-muted/40">
              <td className="px-4 py-3 text-xs font-semibold whitespace-nowrap">
                <Link href={`/agents/${exec.agentId}`} className="hover:text-brand-accent">
                  {exec.agentName}
                </Link>
              </td>
              <td className="max-w-sm truncate px-4 py-3 text-xs text-muted">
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
                {new Date(exec.createdAt).toLocaleString()}
              </td>
              <td className="px-4 py-3">
                <Link href={`/executions/${exec.id}`}>
                  <Button size="sm" variant="outline">
                    View Details
                  </Button>
                </Link>
              </td>
            </tr>
          ))}
        </DataTable>
      )}
    </div>
  );
}
