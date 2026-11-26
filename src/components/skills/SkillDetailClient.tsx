"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, Pencil, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/http/client";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormField, Input, Textarea } from "@/components/ui/FormControls";
import { MarkdownRenderer } from "@/components/ui/MarkdownRenderer";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import type { AgentDTO, SkillDTO } from "@/types/agent";

export function SkillDetailClient({ skillId }: { skillId: string }) {
  const router = useRouter();
  const { toast } = useToast();

  const [skill, setSkill] = useState<SkillDTO | null>(null);
  const [agents, setAgents] = useState<AgentDTO[]>([]);
  const [selectedAgentIds, setSelectedAgentIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingAssign, setSavingAssign] = useState(false);

  const [editOpen, setEditOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [instructionsMarkdown, setInstructionsMarkdown] = useState("");
  const [editorMode, setEditorMode] = useState<"write" | "preview">("write");
  const [savingEdit, setSavingEdit] = useState(false);

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiFetch<{ skill: SkillDTO }>(`/api/skills/${skillId}`),
      apiFetch<{ agents: AgentDTO[] }>("/api/agents"),
    ])
      .then(([skillRes, agentsRes]) => {
        if (!active) return;
        setSkill(skillRes.skill);
        setAgents(agentsRes.agents);
        setSelectedAgentIds(skillRes.skill.assignedAgents.map((a) => a.id));
        setName(skillRes.skill.name);
        setDescription(skillRes.skill.description);
        setInstructionsMarkdown(skillRes.skill.instructionsMarkdown);
      })
      .catch(() => null)
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [skillId]);

  async function handleSaveAssignments() {
    if (!skill) return;
    setSavingAssign(true);
    try {
      const { skill: updated } = await apiFetch<{ skill: SkillDTO }>(
        `/api/skills/${skill.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ assignedAgentIds: selectedAgentIds }),
        }
      );
      setSkill(updated);
      toast({ title: "Agent assignments updated", tone: "success" });
    } catch (err) {
      toast({
        title: "Assignment failed",
        description: err instanceof Error ? err.message : "Could not assign skill.",
        tone: "error",
      });
    } finally {
      setSavingAssign(false);
    }
  }

  async function handleSaveEdit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!skill) return;
    setSavingEdit(true);
    try {
      const { skill: updated } = await apiFetch<{ skill: SkillDTO }>(
        `/api/skills/${skill.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ name, description, instructionsMarkdown }),
        }
      );
      setSkill(updated);
      setEditOpen(false);
      toast({ title: "Skill updated", tone: "success" });
    } catch (err) {
      toast({
        title: "Update failed",
        description: err instanceof Error ? err.message : "Could not update skill.",
        tone: "error",
      });
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDelete() {
    if (!skill) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/skills/${skill.id}`, { method: "DELETE" });
      toast({ title: "Skill deleted", tone: "success" });
      router.push("/skills");
    } catch (err) {
      toast({
        title: "Delete failed",
        description: err instanceof Error ? err.message : "Could not delete skill.",
        tone: "error",
      });
      setDeleting(false);
    }
  }

  if (loading) return <Skeleton className="h-64" />;

  if (!skill) {
    return (
      <EmptyState
        icon={BookOpen}
        title="Skill not found"
        description="This skill may have been deleted."
        action={
          <Link href="/skills">
            <Button variant="outline">Back to Skills</Button>
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Skills", href: "/skills" },
          { label: skill.name },
        ]}
        title={skill.name}
        description={skill.description}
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
            <CardTitle>Markdown Instructions</CardTitle>
            <CardDescription>
              Created {new Date(skill.createdAt).toLocaleString()} · Updated{" "}
              {new Date(skill.updatedAt).toLocaleString()}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="rounded-xl border border-border bg-background p-5">
              <MarkdownRenderer content={skill.instructionsMarkdown} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Assigned Agents</CardTitle>
            <CardDescription>
              Assign or remove this skill from agents in your workspace.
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
        title={`Edit ${skill.name}`}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <FormField label="Skill Name" htmlFor="edit-skill-name" required>
            <Input
              id="edit-skill-name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </FormField>
          <FormField label="Description" htmlFor="edit-skill-desc" required>
            <Input
              id="edit-skill-desc"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </FormField>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="edit-skill-md" className="block text-xs font-medium">
                Markdown Instructions
              </label>
              <div className="inline-flex rounded-lg border border-border bg-background p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setEditorMode("write")}
                  className={`rounded-md px-2.5 py-1 font-medium ${
                    editorMode === "write" ? "bg-surface-muted text-foreground" : "text-muted"
                  }`}
                >
                  Write
                </button>
                <button
                  type="button"
                  onClick={() => setEditorMode("preview")}
                  className={`rounded-md px-2.5 py-1 font-medium ${
                    editorMode === "preview" ? "bg-surface-muted text-foreground" : "text-muted"
                  }`}
                >
                  Preview
                </button>
              </div>
            </div>
            {editorMode === "write" ? (
              <Textarea
                id="edit-skill-md"
                required
                rows={10}
                value={instructionsMarkdown}
                onChange={(e) => setInstructionsMarkdown(e.target.value)}
                className="font-mono text-xs"
              />
            ) : (
              <div className="min-h-56 max-h-80 overflow-y-auto rounded-lg border border-border bg-background p-4">
                <MarkdownRenderer content={instructionsMarkdown} />
              </div>
            )}
          </div>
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
        title="Delete Skill"
        description={`Delete "${skill.name}"? This removes it from all assigned agents.`}
        confirmLabel="Delete Skill"
      />
    </div>
  );
}
