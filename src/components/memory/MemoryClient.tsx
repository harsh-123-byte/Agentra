"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Brain, Pencil, Plus, Trash2 } from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/http/client";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormField, Input, Textarea } from "@/components/ui/FormControls";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { PageHeader } from "@/components/ui/PageHeader";
import { SearchBar } from "@/components/ui/SearchBar";
import { PageCardsSkeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import type { MemoryDTO } from "@/types/agent";

export function MemoryClient() {
  const { toast } = useToast();
  const searchParams = useSearchParams();

  const [memories, setMemories] = useState<MemoryDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  const [modalOpen, setModalOpen] = useState(searchParams.get("new") === "1");
  const [editing, setEditing] = useState<MemoryDTO | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [deleteTarget, setDeleteTarget] = useState<MemoryDTO | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch<{ memories: MemoryDTO[] }>("/api/memories")
      .then((res) => {
        if (active) setMemories(res.memories);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load memories.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function openCreate() {
    setEditing(null);
    setTitle("");
    setDescription("");
    setContent("");
    setFormError("");
    setModalOpen(true);
  }

  function openEdit(item: MemoryDTO) {
    setEditing(item);
    setTitle(item.title);
    setDescription(item.description);
    setContent(item.content);
    setFormError("");
    setModalOpen(true);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    if (title.trim().length < 2 || content.trim().length < 4) {
      setFormError("Provide a title and at least 4 characters of memory content.");
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        const { memory } = await apiFetch<{ memory: MemoryDTO }>(
          `/api/memories/${editing.id}`,
          {
            method: "PATCH",
            body: JSON.stringify({
              title: title.trim(),
              description: description.trim(),
              content: content.trim(),
            }),
          }
        );
        setMemories((prev) => prev.map((m) => (m.id === memory.id ? memory : m)));
        toast({ title: "Memory updated", description: memory.title, tone: "success" });
      } else {
        const { memory } = await apiFetch<{ memory: MemoryDTO }>("/api/memories", {
          method: "POST",
          body: JSON.stringify({
            title: title.trim(),
            description: description.trim(),
            content: content.trim(),
          }),
        });
        setMemories((prev) => [memory, ...prev]);
        toast({ title: "Memory created", description: memory.title, tone: "success" });
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(
        err instanceof ApiClientError ? err.message : "Failed to save memory."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteConfirm() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/memories/${deleteTarget.id}`, { method: "DELETE" });
      setMemories((prev) => prev.filter((m) => m.id !== deleteTarget.id));
      toast({ title: "Memory deleted", description: deleteTarget.title, tone: "success" });
      setDeleteTarget(null);
    } catch (err) {
      toast({
        title: "Delete failed",
        description: err instanceof Error ? err.message : "Could not delete memory.",
        tone: "error",
      });
    } finally {
      setDeleting(false);
    }
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return memories;
    return memories.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q) ||
        m.content.toLowerCase().includes(q)
    );
  }, [memories, search]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Memory"
        description="Store persistent facts, preferences, and context blocks that agents retrieve at runtime."
        action={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Create Memory
          </Button>
        }
      />

      <SearchBar
        value={search}
        onChange={setSearch}
        placeholder="Search memories by title or content…"
        ariaLabel="Search memories"
        className="max-w-md"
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
        <PageCardsSkeleton count={4} />
      ) : memories.length === 0 ? (
        <EmptyState
          icon={Brain}
          title="No memory blocks yet"
          description="Memory lets your AI agents remember company context, communication preferences, and recurring guidelines across every run."
          action={
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Create Memory
            </Button>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Brain}
          title="No matching memories"
          description="Try a different search term."
          action={
            <Button variant="outline" onClick={() => setSearch("")}>
              Clear search
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((mem) => (
            <article
              key={mem.id}
              className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <Link
                    href={`/memory/${mem.id}`}
                    className="text-sm font-semibold text-foreground hover:text-brand-accent"
                  >
                    {mem.title}
                  </Link>
                  <span className="text-[11px] text-muted whitespace-nowrap">
                    {new Date(mem.updatedAt).toLocaleDateString()}
                  </span>
                </div>
                {mem.description ? (
                  <p className="mt-1 text-xs text-muted">{mem.description}</p>
                ) : null}
                <p className="mt-3 line-clamp-3 rounded-xl border border-border bg-background p-3 font-mono text-xs text-foreground/85">
                  {mem.content}
                </p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {mem.assignedAgents.length === 0 ? (
                    <span className="text-[11px] text-muted">Unassigned</span>
                  ) : (
                    mem.assignedAgents.map((a) => (
                      <Badge key={a.id} tone="teal">
                        {a.name}
                      </Badge>
                    ))
                  )}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
                <Link href={`/memory/${mem.id}`}>
                  <Button size="sm" variant="outline">
                    View &amp; Assign
                  </Button>
                </Link>
                <div className="flex items-center gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Edit ${mem.title}`}
                    onClick={() => openEdit(mem)}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Delete ${mem.title}`}
                    onClick={() => setDeleteTarget(mem)}
                    className="text-rose-400 hover:bg-rose-500/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.title}` : "Create Memory"}
        description="Memories persist in MongoDB and can be attached to multiple AI agents."
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError ? (
            <div
              role="alert"
              className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300"
            >
              {formError}
            </div>
          ) : null}

          <FormField label="Memory Title" htmlFor="mem-title" required>
            <Input
              id="mem-title"
              required
              minLength={2}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Executive Tone & Company Context"
            />
          </FormField>

          <FormField label="Optional Description" htmlFor="mem-desc">
            <Input
              id="mem-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short note on when to attach this memory"
            />
          </FormField>

          <FormField label="Memory Content" htmlFor="mem-content" required>
            <Textarea
              id="mem-content"
              required
              minLength={4}
              rows={8}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Enter key facts, preferences, VIP contacts, or policies…"
              className="font-mono text-xs leading-relaxed"
            />
          </FormField>

          <div className="flex justify-end gap-2.5 border-t border-border pt-4">
            <Button variant="outline" onClick={() => setModalOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? "Save Changes" : "Create Memory"}
            </Button>
          </div>
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        loading={deleting}
        title="Delete Memory"
        description={`Delete "${deleteTarget?.title ?? ""}"? It will also be removed from any assigned agents.`}
        confirmLabel="Delete Memory"
      />
    </div>
  );
}
