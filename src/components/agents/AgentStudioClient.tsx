"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Bot,
  Copy,
  Cpu,
  Pencil,
  Play,
  Plus,
  Trash2,
  Wrench,
} from "lucide-react";
import { apiFetch } from "@/lib/http/client";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Select } from "@/components/ui/FormControls";
import { PageHeader } from "@/components/ui/PageHeader";
import { SearchBar } from "@/components/ui/SearchBar";
import { PageCardsSkeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { AgentFormModal } from "./AgentFormModal";
import type { AgentDTO } from "@/types/agent";

export function AgentStudioClient() {
  const { toast } = useToast();
  const searchParams = useSearchParams();

  const [agents, setAgents] = useState<AgentDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [sortBy, setSortBy] = useState<"updated" | "name" | "created">("updated");

  const [modalOpen, setModalOpen] = useState(searchParams.get("new") === "1");
  const [editingAgent, setEditingAgent] = useState<AgentDTO | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AgentDTO | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch<{ agents: AgentDTO[] }>("/api/agents")
      .then((data) => {
        if (active) setAgents(data.agents);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load agents.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredAgents = useMemo(() => {
    const query = search.trim().toLowerCase();
    const list = agents.filter((agent) => {
      if (statusFilter === "active" && !agent.isActive) return false;
      if (statusFilter === "inactive" && agent.isActive) return false;
      if (!query) return true;
      return (
        agent.name.toLowerCase().includes(query) ||
        agent.description.toLowerCase().includes(query) ||
        agent.modelName.toLowerCase().includes(query)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === "name") return a.name.localeCompare(b.name);
      if (sortBy === "created") {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
  }, [agents, search, statusFilter, sortBy]);

  async function handleDuplicate(agent: AgentDTO) {
    try {
      const { agent: copy } = await apiFetch<{ agent: AgentDTO }>(
        `/api/agents/${agent.id}/duplicate`,
        { method: "POST" }
      );
      setAgents((prev) => [copy, ...prev]);
      toast({ title: "Agent duplicated", description: copy.name, tone: "success" });
    } catch (err) {
      toast({
        title: "Duplicate failed",
        description: err instanceof Error ? err.message : "Could not duplicate agent.",
        tone: "error",
      });
    }
  }

  async function handleDeleteConfirm() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/agents/${deleteTarget.id}`, { method: "DELETE" });
      setAgents((prev) => prev.filter((a) => a.id !== deleteTarget.id));
      toast({
        title: "Agent deleted",
        description: deleteTarget.name,
        tone: "success",
      });
      setDeleteTarget(null);
    } catch (err) {
      toast({
        title: "Delete failed",
        description: err instanceof Error ? err.message : "Could not delete agent.",
        tone: "error",
      });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Agents"
        description="Create and manage your AI agents, model bindings, tools, memories, and skills."
        action={
          <Button
            onClick={() => {
              setEditingAgent(null);
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Create Agent
          </Button>
        }
      />

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center gap-3">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search agents by name, description, or model…"
          ariaLabel="Search agents"
          className="min-w-60 flex-1"
        />
        <div className="w-36">
          <Select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "all" | "active" | "inactive")
            }
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </Select>
        </div>
        <div className="w-40">
          <Select
            aria-label="Sort agents"
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as "updated" | "name" | "created")
            }
          >
            <option value="updated">Last updated</option>
            <option value="created">Created date</option>
            <option value="name">Name (A–Z)</option>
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
        <PageCardsSkeleton count={6} />
      ) : agents.length === 0 ? (
        <EmptyState
          icon={Bot}
          title="No agents yet"
          description="Create your first AI agent to attach an LLM, Gmail read-only tools, memories, and Markdown skills."
          action={
            <Button
              onClick={() => {
                setEditingAgent(null);
                setModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Create Agent
            </Button>
          }
        />
      ) : filteredAgents.length === 0 ? (
        <EmptyState
          icon={Bot}
          title="No matching agents"
          description="Try clearing your search query or status filter."
          action={
            <Button
              variant="outline"
              onClick={() => {
                setSearch("");
                setStatusFilter("all");
              }}
            >
              Reset filters
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredAgents.map((agent) => (
            <article
              key={agent.id}
              className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-5 transition hover:border-foreground/25"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <Link
                    href={`/agents/${agent.id}`}
                    className="text-sm font-semibold text-foreground hover:text-brand-accent"
                  >
                    {agent.name}
                  </Link>
                  <Badge tone={agent.isActive ? "emerald" : "neutral"}>
                    {agent.isActive ? "Active" : "Inactive"}
                  </Badge>
                </div>

                <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-muted">
                  {agent.description}
                </p>

                <dl className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-border bg-background p-3 text-[11px]">
                  <div>
                    <dt className="text-muted">Assigned LLM</dt>
                    <dd className="mt-0.5 flex items-center gap-1 truncate font-medium text-foreground">
                      <Cpu className="h-3 w-3 shrink-0 text-brand-accent" />
                      <span className="truncate">
                        {agent.llmConfigName || agent.modelName}
                      </span>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">Assigned Tools</dt>
                    <dd className="mt-0.5 flex items-center gap-1 font-medium text-foreground tabular-nums">
                      <Wrench className="h-3 w-3 text-muted" />
                      {agent.tools.length} tool{agent.tools.length === 1 ? "" : "s"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">Created</dt>
                    <dd className="mt-0.5 text-foreground/90">
                      {new Date(agent.createdAt).toLocaleDateString()}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">Last Updated</dt>
                    <dd className="mt-0.5 text-foreground/90">
                      {new Date(agent.updatedAt).toLocaleDateString()}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3.5">
                <div className="flex items-center gap-1.5">
                  <Link href={`/agents/${agent.id}`}>
                    <Button size="sm" variant="outline">
                      Open
                    </Button>
                  </Link>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Edit ${agent.name}`}
                    onClick={() => {
                      setEditingAgent(agent);
                      setModalOpen(true);
                    }}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Duplicate ${agent.name}`}
                    onClick={() => void handleDuplicate(agent)}
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Delete ${agent.name}`}
                    onClick={() => setDeleteTarget(agent)}
                    className="text-rose-400 hover:bg-rose-500/10 hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>

                <Link href={`/agents/${agent.id}/playground`}>
                  <Button size="sm">
                    <Play className="h-3 w-3" />
                    Run
                  </Button>
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}

      <AgentFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        editingAgent={editingAgent}
        onSaved={(saved, isEdit) => {
          setAgents((prev) =>
            isEdit
              ? prev.map((a) => (a.id === saved.id ? saved : a))
              : [saved, ...prev]
          );
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        loading={deleting}
        title="Delete Agent"
        description={`Delete "${deleteTarget?.name ?? ""}" and its conversation history? This action cannot be undone.`}
        confirmLabel="Delete Agent"
      />
    </div>
  );
}
