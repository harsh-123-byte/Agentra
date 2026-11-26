"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Brain, Pencil, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/http/client";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormField, Input, Textarea } from "@/components/ui/FormControls";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import type { AgentDTO, MemoryDTO } from "@/types/agent";

export function MemoryDetailClient({ memoryId }: { memoryId: string }) {
  const router = useRouter();
  const { toast } = useToast();

  const [memory, setMemory] = useState<MemoryDTO | null>(null);
  const [agents, setAgents] = useState<AgentDTO[]>([]);
  const [selectedAgentIds, setSelectedAgentIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingAssign, setSavingAssign] = useState(false);

  const [editOpen, setEditOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [content, setContent] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiFetch<{ memory: MemoryDTO }>(`/api/memories/${memoryId}`),
      apiFetch<{ agents: AgentDTO[] }>("/api/agents"),
    ])
      .then(([memRes, agentsRes]) => {
        if (!active) return;
        setMemory(memRes.memory);
        setAgents(agentsRes.agents);
        setSelectedAgentIds(memRes.memory.assignedAgents.map((a) => a.id));
        setTitle(memRes.memory.title);
        setDescription(memRes.memory.description);
        setContent(memRes.memory.content);
      })
      .catch(() => null)
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [memoryId]);

  async function handleSaveAssignments() {
    if (!memory) return;
    setSavingAssign(true);
    try {
      const { memory: updated } = await apiFetch<{ memory: MemoryDTO }>(
        `/api/memories/${memory.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ assignedAgentIds: selectedAgentIds }),
        }
      );
      setMemory(updated);
      toast({ title: "Agent assignments updated", tone: "success" });
    } catch (err) {
      toast({
        title: "Assignment failed",
        description: err instanceof Error ? err.message : "Could not update assignments.",
        tone: "error",
      });
    } finally {
      setSavingAssign(false);
    }
  }

  async function handleSaveEdit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!memory) return;
    setSavingEdit(true);
    try {
      const { memory: updated } = await apiFetch<{ memory: MemoryDTO }>(
        `/api/memories/${memory.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ title, description, content }),
        }
      );
      setMemory(updated);
      setEditOpen(false);
      toast({ title: "Memory updated", tone: "success" });
    } catch (err) {
      toast({
        title: "Update failed",
        description: err instanceof Error ? err.message : "Could not update memory.",
        tone: "error",
      });
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDelete() {
    if (!memory) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/memories/${memory.id}`, { method: "DELETE" });
      toast({ title: "Memory deleted", tone: "success" });
      router.push("/memory");
    } catch (err) {
      toast({
        title: "Delete failed",
        description: err instanceof Error ? err.message : "Could not delete memory.",
        tone: "error",
      });
      setDeleting(false);
    }
  }

  if (loading) return <Skeleton className="h-64" />;

  if (!memory) {
    return (
      <EmptyState
        icon={Brain}
        title="Memory not found"
        description="This memory block may have been deleted."
        action={
          <Link href="/memory">
            <Button variant="outline">Back to Memory</Button>
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Memory", href: "/memory" },
          { label: memory.title },
        ]}
        title={memory.title}
        description={memory.description || "Persistent agent memory block."}
        action={
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => setEditOpen(true)}>
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </Button>
            <Button variant="danger" onClick={() => setConfirmDelete(true)}>
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </Button>
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Card>
          <CardHeader>
            <CardTitle>Memory Content</CardTitle>
            <CardDescription>
              Created {new Date(memory.createdAt).toLocaleString()} · Updated{" "}
              {new Date(memory.updatedAt).toLocaleString()}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <pre className="whitespace-pre-wrap rounded-lg border border-border bg-background p-4 font-mono text-xs leading-relaxed">
              {memory.content}
            </pre>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Assigned Agents</CardTitle>
            <CardDescription>
              Assign or remove this memory from agents in your workspace.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {agents.length === 0 ? (
              <p className="text-xs text-muted">No agents created yet.</p>
            ) : (
              <div className="space-y-2">
                {agents.map((agent) => {
                  const checked = selectedAgentIds.includes(agent.id);
                  return (
                    <label
                      key={agent.id}
                      className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-border bg-background px-3 py-2 text-xs"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedAgentIds((prev) =>
                            prev.includes(agent.id)
                              ? prev.filter((x) => x !== agent.id)
                              : [...prev, agent.id]
                          )
                        }
                      />
                      <span className="truncate font-medium">{agent.name}</span>
                    </label>
                  );
                })}
              </div>
            )}
            <Button
              className="w-full"
              loading={savingAssign}
              onClick={() => void handleSaveAssignments()}
              disabled={agents.length === 0}
            >
              Save Agent Assignments
            </Button>
          </CardContent>
        </Card>
      </div>

      <ModalDialog
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit Memory"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <FormField label="Memory Title" htmlFor="edit-mem-title" required>
            <Input
              id="edit-mem-title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </FormField>
          <FormField label="Description" htmlFor="edit-mem-desc">
            <Input
              id="edit-mem-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </FormField>
          <FormField label="Memory Content" htmlFor="edit-mem-content" required>
            <Textarea
              id="edit-mem-content"
              required
              rows={8}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="font-mono text-xs"
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={savingEdit}>
              Save Changes
            </Button>
          </div>
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Memory"
        description={`Delete "${memory.title}"? This removes it from all assigned agents.`}
        confirmLabel="Delete Memory"
      />
    </div>
  );
}
