"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Cpu, ExternalLink } from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/http/client";
import { getDefaultModelForProvider, getModelsForProvider } from "@/lib/llm/catalog";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { FormField, Input, Select, Textarea } from "@/components/ui/FormControls";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { useToast } from "@/components/ui/Toast";
import type {
  AgentDTO,
  CreateAgentInput,
  MemoryDTO,
  SkillDTO,
  ToolIntegrationDTO,
} from "@/types/agent";
import type { LLMConfigDTO, LLMProviderId } from "@/types/llm";

interface AgentFormModalProps {
  open: boolean;
  onClose: () => void;
  editingAgent: AgentDTO | null;
  onSaved: (agent: AgentDTO, isEdit: boolean) => void;
}

export function AgentFormModal({
  open,
  onClose,
  editingAgent,
  onSaved,
}: AgentFormModalProps) {
  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={editingAgent ? `Edit ${editingAgent.name}` : "Create AI Agent"}
      description="Configure identity, LLM provider, tools, persistent memories, and Markdown skills."
      maxWidthClass="max-w-2xl"
    >
      {open ? (
        <AgentFormBody
          key={editingAgent?.id ?? "new"}
          editingAgent={editingAgent}
          onClose={onClose}
          onSaved={onSaved}
        />
      ) : null}
    </ModalDialog>
  );
}

function AgentFormBody({
  editingAgent,
  onClose,
  onSaved,
}: Omit<AgentFormModalProps, "open">) {
  const { toast } = useToast();

  const [name, setName] = useState(editingAgent?.name ?? "");
  const [description, setDescription] = useState(editingAgent?.description ?? "");
  const [systemPrompt, setSystemPrompt] = useState(
    editingAgent?.systemPrompt ??
      "You are a focused, reliable AI agent. Follow assigned skills, use available memory, and respond clearly."
  );
  const [llmConfigId, setLlmConfigId] = useState(editingAgent?.llmConfigId ?? "");
  const [provider, setProvider] = useState<LLMProviderId>(
    editingAgent?.provider ?? "gemini"
  );
  const [modelName, setModelName] = useState(
    editingAgent?.modelName ?? "gemini-3.8-flash"
  );
  const [selectedTools, setSelectedTools] = useState<string[]>(
    editingAgent?.tools ?? []
  );
  const [selectedMemoryIds, setSelectedMemoryIds] = useState<string[]>(
    editingAgent?.memoryIds ?? []
  );
  const [selectedSkillIds, setSelectedSkillIds] = useState<string[]>(
    editingAgent?.skillIds ?? []
  );
  const [isActive, setIsActive] = useState(editingAgent?.isActive ?? true);

  const [llms, setLlms] = useState<LLMConfigDTO[]>([]);
  const [tools, setTools] = useState<ToolIntegrationDTO[]>([]);
  const [memories, setMemories] = useState<MemoryDTO[]>([]);
  const [skills, setSkills] = useState<SkillDTO[]>([]);
  const [loadingDeps, setLoadingDeps] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      apiFetch<{ llms: LLMConfigDTO[] }>("/api/llms"),
      apiFetch<{ tools: ToolIntegrationDTO[] }>("/api/tools"),
      apiFetch<{ memories: MemoryDTO[] }>("/api/memories"),
      apiFetch<{ skills: SkillDTO[] }>("/api/skills"),
    ])
      .then(([llmRes, toolRes, memRes, skillRes]) => {
        if (!active) return;
        setLlms(llmRes.llms);
        setTools(toolRes.tools);
        setMemories(memRes.memories);
        setSkills(skillRes.skills);
        if (!editingAgent && llmRes.llms[0]) {
          setLlmConfigId(llmRes.llms[0].id);
          setProvider(llmRes.llms[0].provider);
          setModelName(llmRes.llms[0].modelName);
        }
      })
      .catch(() => null)
      .finally(() => {
        if (active) setLoadingDeps(false);
      });

    return () => {
      active = false;
    };
  }, [editingAgent]);

  function handleLlmConfigChange(nextId: string) {
    setLlmConfigId(nextId);
    const chosen = llms.find((l) => l.id === nextId);
    if (chosen) {
      setProvider(chosen.provider);
      setModelName(chosen.modelName);
    }
  }

  function toggleValue(list: string[], id: string, setter: (v: string[]) => void) {
    setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (name.trim().length < 2) {
      setError("Agent name must be at least 2 characters.");
      return;
    }
    if (description.trim().length < 4) {
      setError("Description must be at least 4 characters.");
      return;
    }
    if (systemPrompt.trim().length < 4) {
      setError("System instructions must be at least 4 characters.");
      return;
    }

    setSaving(true);
    const payload: CreateAgentInput = {
      name: name.trim(),
      description: description.trim(),
      systemPrompt: systemPrompt.trim(),
      provider,
      modelName,
      ...(llmConfigId ? { llmConfigId } : {}),
      tools: selectedTools,
      memoryIds: selectedMemoryIds,
      skillIds: selectedSkillIds,
      isActive,
    };

    try {
      if (editingAgent) {
        const { agent } = await apiFetch<{ agent: AgentDTO }>(
          `/api/agents/${editingAgent.id}`,
          { method: "PATCH", body: JSON.stringify(payload) }
        );
        toast({ title: "Agent updated", description: agent.name, tone: "success" });
        onSaved(agent, true);
      } else {
        const { agent } = await apiFetch<{ agent: AgentDTO }>("/api/agents", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        toast({ title: "Agent created", description: agent.name, tone: "success" });
        onSaved(agent, false);
      }
      onClose();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Failed to save agent."
      );
    } finally {
      setSaving(false);
    }
  }

  const selectedLlm = llms.find((l) => l.id === llmConfigId);

  return (
      <form onSubmit={handleSubmit} className="space-y-6">
        {error ? (
          <div
            role="alert"
            className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300"
          >
            {error}
          </div>
        ) : null}

        {/* Basic Information */}
        <section className="space-y-3.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
            Basic Information
          </h2>
          <FormField label="Agent Name" htmlFor="agent-name" required>
            <Input
              id="agent-name"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Executive Inbox Analyst"
            />
          </FormField>
          <FormField label="Description" htmlFor="agent-description" required>
            <Input
              id="agent-description"
              required
              minLength={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What does this agent handle?"
            />
          </FormField>
          <FormField label="System Instructions" htmlFor="agent-instructions" required>
            <Textarea
              id="agent-instructions"
              required
              minLength={4}
              rows={4}
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              placeholder="Define role, tone, constraints, and expected output format…"
            />
          </FormField>
          <label className="flex items-center gap-2 text-xs text-foreground">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-3.5 w-3.5 rounded"
            />
            Agent is active and available to run
          </label>
        </section>

        {/* LLM Configuration */}
        <section className="space-y-3 border-t border-border pt-5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
              LLM Configuration
            </h2>
            <Link
              href="/llms?new=1"
              className="inline-flex items-center gap-1 text-xs font-medium text-brand-accent hover:underline"
            >
              Add LLM <ExternalLink className="h-3 w-3" />
            </Link>
          </div>

          {loadingDeps ? (
            <p className="text-xs text-muted">Loading configured LLMs…</p>
          ) : llms.length === 0 ? (
            <div className="space-y-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3.5">
              <div className="flex items-start gap-2.5 text-xs text-amber-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-medium">No saved LLM configuration found</p>
                  <p className="mt-0.5 text-muted">
                    Add a Gemini or OpenAI configuration on the{" "}
                    <Link href="/llms?new=1" className="text-brand-accent underline">
                      LLMs page
                    </Link>{" "}
                    to test and bind an API key, or choose a default model below (requires server env key).
                  </p>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <FormField label="Fallback Provider" htmlFor="fallback-provider">
                  <Select
                    id="fallback-provider"
                    value={provider}
                    onChange={(e) => {
                      const next = e.target.value as LLMProviderId;
                      setProvider(next);
                      setModelName(getDefaultModelForProvider(next));
                    }}
                  >
                    <option value="gemini">Google Gemini</option>
                    <option value="openai">OpenAI</option>
                  </Select>
                </FormField>
                <FormField label="Model" htmlFor="fallback-model">
                  <Select
                    id="fallback-model"
                    value={modelName}
                    onChange={(e) => setModelName(e.target.value)}
                  >
                    {getModelsForProvider(provider).map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </Select>
                </FormField>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              <FormField label="Assigned LLM" htmlFor="agent-llm-select">
                <Select
                  id="agent-llm-select"
                  value={llmConfigId}
                  onChange={(e) => handleLlmConfigChange(e.target.value)}
                >
                  <option value="">Select a configured LLM…</option>
                  {llms.map((llm) => (
                    <option key={llm.id} value={llm.id}>
                      {llm.name} — {llm.provider === "gemini" ? "Gemini" : "OpenAI"} ({llm.modelName})
                    </option>
                  ))}
                </Select>
              </FormField>
              {selectedLlm ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2 text-xs">
                  <span className="inline-flex items-center gap-2">
                    <Cpu className="h-3.5 w-3.5 text-brand-accent" />
                    <span className="font-medium">
                      {selectedLlm.provider === "gemini" ? "Google Gemini" : "OpenAI"}
                    </span>
                    <span className="font-mono text-muted">{selectedLlm.modelName}</span>
                  </span>
                  <Badge
                    tone={
                      selectedLlm.status === "connected"
                        ? "emerald"
                        : selectedLlm.status === "failed"
                          ? "rose"
                          : "neutral"
                    }
                  >
                    {selectedLlm.status === "connected" ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : null}
                    {selectedLlm.status}
                  </Badge>
                </div>
              ) : null}
            </div>
          )}
        </section>

        {/* Tools */}
        <section className="space-y-3 border-t border-border pt-5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
              Tools ({selectedTools.length} selected)
            </h2>
            <Link
              href="/tools"
              className="inline-flex items-center gap-1 text-xs font-medium text-brand-accent hover:underline"
            >
              Manage tools <ExternalLink className="h-3 w-3" />
            </Link>
          </div>
          <div className="space-y-2">
            {tools.map((tool) => {
              const checked = selectedTools.includes(tool.id);
              return (
                <label
                  key={tool.id}
                  className={`flex cursor-pointer items-start justify-between gap-3 rounded-xl border p-3 transition ${
                    checked
                      ? "border-brand/60 bg-brand/5"
                      : "border-border bg-background hover:bg-surface-muted/40"
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        toggleValue(selectedTools, tool.id, setSelectedTools)
                      }
                      className="mt-0.5 h-4 w-4 rounded"
                    />
                    <div>
                      <p className="text-xs font-semibold">{tool.name}</p>
                      <p className="mt-0.5 text-xs text-muted">{tool.description}</p>
                    </div>
                  </div>
                  <Badge
                    tone={
                      tool.state === "connected"
                        ? "emerald"
                        : tool.state === "configuration_required"
                          ? "amber"
                          : "neutral"
                    }
                  >
                    {tool.state.replace("_", " ")}
                  </Badge>
                </label>
              );
            })}
          </div>
        </section>

        {/* Memory */}
        <section className="space-y-3 border-t border-border pt-5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
              Memory ({selectedMemoryIds.length} selected)
            </h2>
            <Link
              href="/memory?new=1"
              className="inline-flex items-center gap-1 text-xs font-medium text-brand-accent hover:underline"
            >
              New memory <ExternalLink className="h-3 w-3" />
            </Link>
          </div>
          {memories.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border p-3 text-xs text-muted">
              No memory blocks created yet. Create one in Memory to attach persistent context.
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {memories.map((mem) => {
                const checked = selectedMemoryIds.includes(mem.id);
                return (
                  <label
                    key={mem.id}
                    className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-2.5 text-xs transition ${
                      checked
                        ? "border-brand/60 bg-brand/5"
                        : "border-border bg-background hover:bg-surface-muted/40"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        toggleValue(selectedMemoryIds, mem.id, setSelectedMemoryIds)
                      }
                      className="mt-0.5 h-3.5 w-3.5 rounded"
                    />
                    <div className="min-w-0">
                      <p className="truncate font-medium">{mem.title}</p>
                      <p className="truncate text-[11px] text-muted">
                        {mem.description || mem.content}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          )}
        </section>

        {/* Skills */}
        <section className="space-y-3 border-t border-border pt-5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
              Skills ({selectedSkillIds.length} selected)
            </h2>
            <Link
              href="/skills?new=1"
              className="inline-flex items-center gap-1 text-xs font-medium text-brand-accent hover:underline"
            >
              New skill <ExternalLink className="h-3 w-3" />
            </Link>
          </div>
          {skills.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border p-3 text-xs text-muted">
              No skills created yet. Create Markdown skill playbooks in Skills.
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {skills.map((skill) => {
                const checked = selectedSkillIds.includes(skill.id);
                return (
                  <label
                    key={skill.id}
                    className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-2.5 text-xs transition ${
                      checked
                        ? "border-brand/60 bg-brand/5"
                        : "border-border bg-background hover:bg-surface-muted/40"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        toggleValue(selectedSkillIds, skill.id, setSelectedSkillIds)
                      }
                      className="mt-0.5 h-3.5 w-3.5 rounded"
                    />
                    <div className="min-w-0">
                      <p className="truncate font-medium">{skill.name}</p>
                      <p className="truncate text-[11px] text-muted">
                        {skill.description}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          )}
        </section>

        <div className="flex justify-end gap-2.5 border-t border-border pt-4">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            {editingAgent ? "Save Changes" : "Create Agent"}
          </Button>
        </div>
      </form>
  );
}
