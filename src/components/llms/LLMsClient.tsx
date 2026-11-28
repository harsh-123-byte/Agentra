"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Cpu,
  Eye,
  EyeOff,
  Lock,
  Pencil,
  PlugZap,
  Plus,
  Trash2,
  Zap,
} from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/http/client";
import { getDefaultModelForProvider, getModelsForProvider } from "@/lib/llm/catalog";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormField, Input, Select, Textarea } from "@/components/ui/FormControls";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageCardsSkeleton } from "@/components/ui/Skeleton";
import { DataTable } from "@/components/ui/Table";
import { useToast } from "@/components/ui/Toast";
import type { LLMConfigDTO, LLMProviderId, LLMTestResult } from "@/types/llm";

export function LLMsClient() {
  const { toast } = useToast();
  const searchParams = useSearchParams();

  const [llms, setLlms] = useState<LLMConfigDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [modalOpen, setModalOpen] = useState(searchParams.get("new") === "1");
  const [editing, setEditing] = useState<LLMConfigDTO | null>(null);
  const [name, setName] = useState("");
  const [provider, setProvider] = useState<LLMProviderId>("gemini");
  const [modelName, setModelName] = useState("gemini-3.5-flash-lite");
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [testingInline, setTestingInline] = useState(false);
  const [inlineTestResult, setInlineTestResult] = useState<LLMTestResult | null>(null);
  const [testingId, setTestingId] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<LLMConfigDTO | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch<{ llms: LLMConfigDTO[] }>("/api/llms")
      .then((res) => {
        if (active) setLlms(res.llms);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load LLMs.");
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
    setProvider("gemini");
    setModelName("gemini-3.5-flash-lite");
    setApiKey("");
    setShowKey(false);
    setDescription("");
    setFormError("");
    setInlineTestResult(null);
    setModalOpen(true);
  }

  function openEdit(item: LLMConfigDTO) {
    setEditing(item);
    setName(item.name);
    setProvider(item.provider);
    setModelName(item.modelName);
    setApiKey("");
    setShowKey(false);
    setDescription(item.description);
    setFormError("");
    setInlineTestResult(null);
    setModalOpen(true);
  }

  function handleProviderPick(nextProvider: LLMProviderId) {
    setProvider(nextProvider);
    setModelName(getDefaultModelForProvider(nextProvider));
    setInlineTestResult(null);
  }

  async function handleInlineTest() {
    if (!apiKey.trim()) {
      setInlineTestResult({
        connected: false,
        provider,
        modelName,
        message: "Enter an API key above to test the connection.",
      });
      return;
    }
    setTestingInline(true);
    setInlineTestResult(null);
    try {
      const { result } = await apiFetch<{ result: LLMTestResult }>("/api/llms/test", {
        method: "POST",
        body: JSON.stringify({ provider, modelName, apiKey: apiKey.trim() }),
      });
      setInlineTestResult(result);
    } catch (err) {
      setInlineTestResult({
        connected: false,
        provider,
        modelName,
        message: err instanceof Error ? err.message : "Connection test failed.",
      });
    } finally {
      setTestingInline(false);
    }
  }

  async function handleTestSaved(item: LLMConfigDTO) {
    setTestingId(item.id);
    try {
      const { llm, result } = await apiFetch<{
        llm: LLMConfigDTO;
        result: LLMTestResult;
      }>(`/api/llms/${item.id}/test`, { method: "POST" });

      setLlms((prev) => prev.map((x) => (x.id === llm.id ? llm : x)));
      toast({
        title: result.connected ? "Connection verified" : "Connection failed",
        description: result.message,
        tone: result.connected ? "success" : "error",
      });
    } catch (err) {
      toast({
        title: "Connection test error",
        description: err instanceof Error ? err.message : "Test failed.",
        tone: "error",
      });
    } finally {
      setTestingId(null);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    if (name.trim().length < 2) {
      setFormError("Configuration name must be at least 2 characters.");
      return;
    }
    if (!editing && apiKey.trim().length < 8) {
      setFormError("Enter a valid API key.");
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        const { llm } = await apiFetch<{ llm: LLMConfigDTO }>(
          `/api/llms/${editing.id}`,
          {
            method: "PATCH",
            body: JSON.stringify({
              name: name.trim(),
              provider,
              modelName,
              description: description.trim(),
              ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}),
            }),
          }
        );
        setLlms((prev) => prev.map((x) => (x.id === llm.id ? llm : x)));
        toast({ title: "LLM configuration updated", description: llm.name, tone: "success" });
      } else {
        const { llm } = await apiFetch<{ llm: LLMConfigDTO }>("/api/llms", {
          method: "POST",
          body: JSON.stringify({
            name: name.trim(),
            provider,
            modelName,
            apiKey: apiKey.trim(),
            description: description.trim(),
          }),
        });
        setLlms((prev) => [llm, ...prev]);
        toast({ title: "LLM configuration added", description: llm.name, tone: "success" });
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(
        err instanceof ApiClientError ? err.message : "Failed to save LLM configuration."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteConfirm() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/llms/${deleteTarget.id}`, { method: "DELETE" });
      setLlms((prev) => prev.filter((x) => x.id !== deleteTarget.id));
      toast({ title: "LLM removed", description: deleteTarget.name, tone: "success" });
      setDeleteTarget(null);
    } catch (err) {
      toast({
        title: "Delete failed",
        description: err instanceof Error ? err.message : "Failed to delete LLM.",
        tone: "error",
      });
    } finally {
      setDeleting(false);
    }
  }

  const models = getModelsForProvider(provider);

  return (
    <div className="space-y-6">
      <PageHeader
        title="LLMs"
        description="Configure Google Gemini and OpenAI API credentials, choose default models, and test live connectivity."
        action={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Add LLM
          </Button>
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
        <PageCardsSkeleton count={3} />
      ) : llms.length === 0 ? (
        <EmptyState
          icon={Cpu}
          title="No LLM configurations yet"
          description="Add a Google Gemini or OpenAI API key to run your AI agents and verify live model connectivity."
          action={
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Add LLM
            </Button>
          }
        />
      ) : (
        <DataTable
          caption="Configured LLMs"
          headers={["Configuration", "Provider", "Model", "Key", "Status", "Created", "Actions"]}
        >
          {llms.map((item) => (
            <tr key={item.id} className="hover:bg-surface-muted/40">
              <td className="px-4 py-3">
                <p className="text-xs font-semibold text-foreground">{item.name}</p>
                {item.description ? (
                  <p className="max-w-52 truncate text-[11px] text-muted">
                    {item.description}
                  </p>
                ) : null}
                {item.status === "failed" && item.lastError ? (
                  <p className="mt-1 max-w-60 truncate text-[11px] text-rose-400">
                    {item.lastError}
                  </p>
                ) : null}
              </td>
              <td className="px-4 py-3 text-xs whitespace-nowrap">
                {item.provider === "gemini" ? "Google Gemini" : "OpenAI"}
              </td>
              <td className="px-4 py-3 font-mono text-xs text-muted whitespace-nowrap">
                {item.modelName}
              </td>
              <td className="px-4 py-3 font-mono text-xs text-muted whitespace-nowrap">
                {item.maskedKeyPreview}
              </td>
              <td className="px-4 py-3">
                <Badge
                  tone={
                    item.status === "connected"
                      ? "emerald"
                      : item.status === "failed"
                        ? "rose"
                        : "neutral"
                  }
                >
                  {item.status}
                </Badge>
              </td>
              <td className="px-4 py-3 text-xs text-muted whitespace-nowrap">
                {new Date(item.createdAt).toLocaleDateString()}
              </td>
              <td className="px-4 py-3">
                <div className="flex items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={testingId === item.id}
                    onClick={() => void handleTestSaved(item)}
                  >
                    <PlugZap className="h-3.5 w-3.5" />
                    Test
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Edit ${item.name}`}
                    onClick={() => openEdit(item)}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Delete ${item.name}`}
                    onClick={() => setDeleteTarget(item)}
                    className="text-rose-400 hover:bg-rose-500/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </td>
            </tr>
          ))}
        </DataTable>
      )}

      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.name}` : "Add LLM Configuration"}
        description="API keys are encrypted with AES-256-GCM on the server and never exposed to the browser."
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

          <FormField label="Configuration Name" htmlFor="llm-name" required>
            <Input
              id="llm-name"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Production Gemini Flash"
            />
          </FormField>

          <fieldset>
            <legend className="mb-1.5 text-xs font-medium text-foreground">
              Provider
            </legend>
            <div className="grid grid-cols-2 gap-3">
              {(
                [
                  {
                    id: "gemini",
                    label: "Google Gemini",
                    sub: "Gemini 3.8 Flash & Hydrogen",
                    icon: Zap,
                  },
                  {
                    id: "openai",
                    label: "OpenAI",
                    sub: "GPT-4o & GPT-4o mini",
                    icon: Cpu,
                  },
                ] as const
              ).map((opt) => {
                const Icon = opt.icon;
                const active = provider === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleProviderPick(opt.id)}
                    className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition ${
                      active
                        ? "border-brand bg-brand/10"
                        : "border-border bg-background hover:bg-surface-muted/40"
                    }`}
                  >
                    <Icon className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent" />
                    <div>
                      <p className="text-xs font-semibold">{opt.label}</p>
                      <p className="text-[11px] text-muted">{opt.sub}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <FormField label="Model" htmlFor="llm-model" required>
            <Select
              id="llm-model"
              value={modelName}
              onChange={(e) => setModelName(e.target.value)}
            >
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label} — {m.description}
                </option>
              ))}
            </Select>
          </FormField>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="llm-key" className="block text-xs font-medium">
                API Key {editing ? "(leave blank to keep existing)" : "*"}
              </label>
              <button
                type="button"
                aria-pressed={showKey}
                onClick={() => setShowKey((prev) => !prev)}
                className="inline-flex items-center gap-1 text-xs text-muted hover:text-foreground"
              >
                {showKey ? (
                  <>
                    <EyeOff className="h-3.5 w-3.5" /> Hide
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5" /> Show
                  </>
                )}
              </button>
            </div>
            <Input
              id="llm-key"
              type={showKey ? "text" : "password"}
              required={!editing}
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={
                provider === "gemini"
                  ? "AIzaSy… (from Google AI Studio)"
                  : "sk-… (from OpenAI Platform)"
              }
            />
            <p className="flex items-center gap-1.5 text-[11px] text-muted">
              <Lock className="h-3 w-3 shrink-0" />
              Credentials stay server-side and are encrypted before storage.
            </p>
          </div>

          <FormField label="Description (Optional)" htmlFor="llm-desc">
            <Textarea
              id="llm-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Notes on usage, quota, or intended agents…"
            />
          </FormField>

          {inlineTestResult ? (
            <div
              role="status"
              className={`flex items-start gap-2 rounded-lg border p-3 text-xs ${
                inlineTestResult.connected
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                  : "border-rose-500/30 bg-rose-500/10 text-rose-300"
              }`}
            >
              {inlineTestResult.connected ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <div>
                <p className="font-medium">
                  {inlineTestResult.connected ? "Connection succeeded" : "Connection failed"}
                </p>
                <p className="mt-0.5 opacity-90">{inlineTestResult.message}</p>
              </div>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
            <Button
              variant="secondary"
              loading={testingInline}
              onClick={() => void handleInlineTest()}
              disabled={saving}
            >
              <PlugZap className="h-3.5 w-3.5" />
              Test Connection
            </Button>
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={() => setModalOpen(false)} disabled={saving}>
                Cancel
              </Button>
              <Button type="submit" loading={saving}>
                {editing ? "Save Changes" : "Save LLM"}
              </Button>
            </div>
          </div>
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        loading={deleting}
        title="Delete LLM Configuration"
        description={`Remove "${deleteTarget?.name ?? ""}"? Agents referencing it will need another LLM selected.`}
        confirmLabel="Delete LLM"
      />
    </div>
  );
}
