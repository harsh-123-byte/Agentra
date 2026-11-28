"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { BookOpen, FileCode2, Pencil, Plus, Trash2 } from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/http/client";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormField, Input, Textarea } from "@/components/ui/FormControls";
import { MarkdownRenderer } from "@/components/ui/MarkdownRenderer";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { PageHeader } from "@/components/ui/PageHeader";
import { SearchBar } from "@/components/ui/SearchBar";
import { PageCardsSkeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import type { SkillDTO } from "@/types/agent";

const EMAIL_MANAGEMENT_TEMPLATE = `# Email Management Skill

## Objective
Triage incoming emails accurately, surface urgent deadlines, and summarize required follow-ups without altering the mailbox.

## Guidelines
1. **Categorize** each message as \`Urgent\`, \`Action Required\`, \`FYI\`, or \`Newsletter\`.
2. **Extract Deadlines**: Highlight any explicit dates, times, or owners mentioned in the email body.
3. **Summarize Concisely**: Provide a 2–3 bullet summary of the sender's core ask.
4. **Draft Response**: Suggest a polite, concise reply when a response is expected.

> Note: Operate strictly in read-only mode. Never claim an email was sent or deleted.`;

export function SkillsClient() {
  const { toast } = useToast();
  const searchParams = useSearchParams();

  const [skills, setSkills] = useState<SkillDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  const [modalOpen, setModalOpen] = useState(searchParams.get("new") === "1");
  const [editing, setEditing] = useState<SkillDTO | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [instructionsMarkdown, setInstructionsMarkdown] = useState("");
  const [editorMode, setEditorMode] = useState<"write" | "preview">("write");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [deleteTarget, setDeleteTarget] = useState<SkillDTO | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch<{ skills: SkillDTO[] }>("/api/skills")
      .then((res) => {
        if (active) setSkills(res.skills);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load skills.");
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
    setName("");
    setDescription("");
    setInstructionsMarkdown("");
    setEditorMode("write");
    setFormError("");
    setModalOpen(true);
  }

  function openEdit(item: SkillDTO) {
    setEditing(item);
    setName(item.name);
    setDescription(item.description);
    setInstructionsMarkdown(item.instructionsMarkdown);
    setEditorMode("write");
    setFormError("");
    setModalOpen(true);
  }

  function applyEmailTemplate() {
    if (!name.trim()) setName("Email Management");
    if (!description.trim()) {
      setDescription(
        "Read-only inbox triage, deadline extraction, and executive summary playbook."
      );
    }
    setInstructionsMarkdown(EMAIL_MANAGEMENT_TEMPLATE);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    if (
      name.trim().length < 2 ||
      description.trim().length < 4 ||
      instructionsMarkdown.trim().length < 4
    ) {
      setFormError("Fill in skill name, description, and Markdown instructions.");
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        const { skill } = await apiFetch<{ skill: SkillDTO }>(
          `/api/skills/${editing.id}`,
          {
            method: "PATCH",
            body: JSON.stringify({
              name: name.trim(),
              description: description.trim(),
              instructionsMarkdown: instructionsMarkdown.trim(),
            }),
          }
        );
        setSkills((prev) => prev.map((s) => (s.id === skill.id ? skill : s)));
        toast({ title: "Skill updated", description: skill.name, tone: "success" });
      } else {
        const { skill } = await apiFetch<{ skill: SkillDTO }>("/api/skills", {
          method: "POST",
          body: JSON.stringify({
            name: name.trim(),
            description: description.trim(),
            instructionsMarkdown: instructionsMarkdown.trim(),
          }),
        });
        setSkills((prev) => [skill, ...prev]);
        toast({ title: "Skill created", description: skill.name, tone: "success" });
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(
        err instanceof ApiClientError ? err.message : "Failed to save skill."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteConfirm() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/skills/${deleteTarget.id}`, { method: "DELETE" });
      setSkills((prev) => prev.filter((s) => s.id !== deleteTarget.id));
      toast({ title: "Skill deleted", description: deleteTarget.name, tone: "success" });
      setDeleteTarget(null);
    } catch (err) {
      toast({
        title: "Delete failed",
        description: err instanceof Error ? err.message : "Could not delete skill.",
        tone: "error",
      });
    } finally {
      setDeleting(false);
    }
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return skills;
    return skills.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.instructionsMarkdown.toLowerCase().includes(q)
    );
  }, [skills, search]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Skills"
        description="Author reusable Markdown instruction playbooks and assign them across your AI agents."
        action={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Create Skill
          </Button>
        }
      />

      <SearchBar
        value={search}
        onChange={setSearch}
        placeholder="Search skills…"
        ariaLabel="Search skills"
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
      ) : skills.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No skills created yet"
          description="Skills are structured Markdown playbooks (such as Email Management) that shape how agents reason and format output."
          action={
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Create Skill
            </Button>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No matching skills"
          description="Try a different search query."
          action={
            <Button variant="outline" onClick={() => setSearch("")}>
              Clear search
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((skill) => (
            <article
              key={skill.id}
              className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <Link
                    href={`/skills/${skill.id}`}
                    className="text-sm font-semibold text-foreground hover:text-brand-accent"
                  >
                    {skill.name}
                  </Link>
                  <span className="text-[11px] text-muted whitespace-nowrap">
                    {new Date(skill.updatedAt).toLocaleDateString()}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-muted">{skill.description}</p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {skill.assignedAgents.length === 0 ? (
                    <span className="text-[11px] text-muted">Unassigned</span>
                  ) : (
                    skill.assignedAgents.map((a) => (
                      <Badge key={a.id} tone="teal">
                        {a.name}
                      </Badge>
                    ))
                  )}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
                <Link href={`/skills/${skill.id}`}>
                  <Button size="sm" variant="outline">
                    View &amp; Assign
                  </Button>
                </Link>
                <div className="flex items-center gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Edit ${skill.name}`}
                    onClick={() => openEdit(skill)}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Delete ${skill.name}`}
                    onClick={() => setDeleteTarget(skill)}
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
        title={editing ? `Edit ${editing.name}` : "Create Skill"}
        description="Write structured Markdown instructions with live preview."
        maxWidthClass="max-w-2xl"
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

          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted">
              Skill Metadata &amp; Playbook
            </span>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={applyEmailTemplate}
            >
              <FileCode2 className="h-3.5 w-3.5" />
              Use Email Management Template
            </Button>
          </div>

          <FormField label="Skill Name" htmlFor="skill-name" required>
            <Input
              id="skill-name"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Email Management"
            />
          </FormField>

          <FormField label="Description" htmlFor="skill-desc" required>
            <Input
              id="skill-desc"
              required
              minLength={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short description of when and how an agent uses this skill"
            />
          </FormField>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="skill-md" className="block text-xs font-medium">
                Markdown Instructions <span className="text-rose-400">*</span>
              </label>
              <div className="inline-flex rounded-lg border border-border bg-background p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setEditorMode("write")}
                  className={`rounded-md px-2.5 py-1 font-medium transition ${
                    editorMode === "write"
                      ? "bg-surface-muted text-foreground"
                      : "text-muted hover:text-foreground"
                  }`}
                >
                  Write
                </button>
                <button
                  type="button"
                  onClick={() => setEditorMode("preview")}
                  className={`rounded-md px-2.5 py-1 font-medium transition ${
                    editorMode === "preview"
                      ? "bg-surface-muted text-foreground"
                      : "text-muted hover:text-foreground"
                  }`}
                >
                  Preview
                </button>
              </div>
            </div>

            {editorMode === "write" ? (
              <Textarea
                id="skill-md"
                required
                rows={10}
                value={instructionsMarkdown}
                onChange={(e) => setInstructionsMarkdown(e.target.value)}
                placeholder="# Skill Instructions&#10;&#10;1. Step one..."
                className="font-mono text-xs leading-relaxed"
              />
            ) : (
              <div className="min-h-56 max-h-80 overflow-y-auto rounded-lg border border-border bg-background p-4">
                {instructionsMarkdown.trim() ? (
                  <MarkdownRenderer content={instructionsMarkdown} />
                ) : (
                  <p className="text-xs text-muted">Nothing to preview yet.</p>
                )}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2.5 border-t border-border pt-4">
            <Button variant="outline" onClick={() => setModalOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? "Save Changes" : "Create Skill"}
            </Button>
          </div>
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        loading={deleting}
        title="Delete Skill"
        description={`Delete "${deleteTarget?.name ?? ""}"? It will be unassigned from all agents.`}
        confirmLabel="Delete Skill"
      />
    </div>
  );
}
