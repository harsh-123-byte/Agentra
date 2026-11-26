"use client";

import { useEffect, useState, type FormEvent, type KeyboardEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bot,
  Loader2,
  MessageSquarePlus,
  Send,
  Trash2,
  User,
} from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/http/client";
import { LLM_MODELS } from "@/lib/llm/catalog";
import { ProviderBadge } from "@/components/ui/Badges";
import type { AgentDTO, ConversationDTO } from "@/types/agent";
import type { LLMProviderId } from "@/types/llm";

export function AgentRunnerClient({ agentId }: { agentId: string }) {
  const [agent, setAgent] = useState<AgentDTO | null>(null);
  const [conversations, setConversations] = useState<ConversationDTO[]>([]);
  const [activeConv, setActiveConv] = useState<ConversationDTO | null>(null);
  const [prompt, setPrompt] = useState("");
  const [overrideModelKey, setOverrideModelKey] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      apiFetch<{ agent: AgentDTO }>(`/api/agents/${agentId}`),
      apiFetch<{ conversations: ConversationDTO[] }>(
        `/api/conversations?agentId=${encodeURIComponent(agentId)}`
      ),
    ])
      .then(([agentRes, convRes]) => {
        if (!active) return;
        setAgent(agentRes.agent);
        setConversations(convRes.conversations);
        setActiveConv(convRes.conversations[0] ?? null);
        setOverrideModelKey(
          `${agentRes.agent.provider}:${agentRes.agent.modelName}`
        );
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load agent.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [agentId]);

  async function submitPrompt() {
    if (!prompt.trim() || !agent || running) return;
    setRunning(true);
    setError("");

    const [overrideProvider, overrideModel] = overrideModelKey.split(":") as [
      LLMProviderId,
      string,
    ];

    try {
      const { conversation } = await apiFetch<{
        conversation: ConversationDTO;
        reply: string;
      }>(`/api/agents/${agent.id}/run`, {
        method: "POST",
        body: JSON.stringify({
          prompt: prompt.trim(),
          conversationId: activeConv?.id,
          overrideProvider,
          overrideModel,
        }),
      });

      setPrompt("");
      setActiveConv(conversation);
      setConversations((prev) => {
        const exists = prev.some((c) => c.id === conversation.id);
        return exists
          ? prev.map((c) => (c.id === conversation.id ? conversation : c))
          : [conversation, ...prev];
      });
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Agent execution failed."
      );
    } finally {
      setRunning(false);
    }
  }

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submitPrompt();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void submitPrompt();
    }
  }

  async function handleDeleteConversation(convId: string) {
    try {
      await apiFetch(`/api/conversations/${convId}`, { method: "DELETE" });
      setConversations((prev) => prev.filter((c) => c.id !== convId));
      if (activeConv?.id === convId) {
        setActiveConv(null);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete conversation."
      );
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl py-12 text-sm text-muted">
        Loading agent workspace…
      </div>
    );
  }

  if (!agent) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Link
          href="/agents"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-brand hover:underline"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Agents
        </Link>
        <div className="rounded-2xl border border-border bg-surface p-6 text-sm text-rose-600">
          {error || "Agent not found."}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/agents"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Agent Studio
          </Link>
          <div className="mt-1 flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight">{agent.name}</h1>
            <ProviderBadge provider={agent.provider} />
          </div>
          <p className="mt-0.5 text-sm text-muted">{agent.description}</p>
        </div>

        <div className="flex items-center gap-3">
          <label htmlFor="runner-model" className="sr-only">
            Model selection
          </label>
          <select
            id="runner-model"
            value={overrideModelKey}
            onChange={(e) => setOverrideModelKey(e.target.value)}
            className="rounded-xl border border-border bg-surface px-3 py-2 text-xs font-medium"
          >
            {LLM_MODELS.map((m) => (
              <option key={m.id} value={`${m.provider}:${m.id}`}>
                {m.provider === "gemini" ? "Gemini" : "OpenAI"} · {m.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setActiveConv(null)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-semibold hover:bg-surface-muted"
          >
            <MessageSquarePlus className="h-4 w-4" />
            New Thread
          </button>
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-700 dark:text-rose-300"
        >
          {error}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        <aside className="rounded-2xl border border-border bg-surface p-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
            Saved Threads
          </h2>
          {conversations.length === 0 ? (
            <p className="mt-3 text-xs text-muted">
              No runs yet. Send a prompt to start a thread.
            </p>
          ) : (
            <ul className="mt-3 space-y-1.5">
              {conversations.map((conv) => (
                <li key={conv.id} className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setActiveConv(conv)}
                    className={`min-w-0 flex-1 truncate rounded-lg px-3 py-2 text-left text-xs font-medium transition ${
                      activeConv?.id === conv.id
                        ? "bg-brand/15 text-brand"
                        : "text-muted hover:bg-surface-muted hover:text-foreground"
                    }`}
                  >
                    {conv.title}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteConversation(conv.id)}
                    aria-label="Delete thread"
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>

        <section className="flex min-h-[520px] flex-col rounded-2xl border border-border bg-surface">
          <div className="flex-1 space-y-4 overflow-y-auto p-6">
            {!activeConv || activeConv.messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center py-12 text-center">
                <Bot className="h-10 w-10 text-brand" />
                <p className="mt-3 text-sm font-semibold">
                  Ready to run {agent.name}
                </p>
                <p className="mt-1 max-w-md text-xs text-muted">
                  System instruction: {agent.systemPrompt}
                </p>
              </div>
            ) : (
              activeConv.messages.map((msg) => {
                const isUser = msg.role === "user";
                return (
                  <div
                    key={msg.id}
                    className={`flex gap-3 ${isUser ? "justify-end" : "justify-start"}`}
                  >
                    {!isUser ? (
                      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand/15 text-brand">
                        <Bot className="h-4 w-4" />
                      </span>
                    ) : null}
                    <div
                      className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                        isUser
                          ? "bg-brand text-white"
                          : "border border-border bg-surface-muted/70"
                      }`}
                    >
                      {msg.content}
                      {!isUser && msg.model ? (
                        <p className="mt-2 text-[11px] text-muted">
                          {msg.provider} · {msg.model}
                          {msg.latencyMs ? ` · ${msg.latencyMs}ms` : ""}
                          {msg.tokensUsed ? ` · ${msg.tokensUsed} tokens` : ""}
                        </p>
                      ) : null}
                    </div>
                    {isUser ? (
                      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-muted">
                        <User className="h-4 w-4" />
                      </span>
                    ) : null}
                  </div>
                );
              })
            )}
          </div>

          <form
            onSubmit={handleFormSubmit}
            className="border-t border-border p-4"
          >
            <div className="flex items-end gap-3">
              <label htmlFor="agent-prompt-input" className="sr-only">
                Prompt for {agent.name}
              </label>
              <textarea
                id="agent-prompt-input"
                rows={2}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={`Ask ${agent.name} anything… (Enter to send, Shift+Enter for new line)`}
                className="min-h-12 flex-1 resize-y rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm"
              />
              <button
                type="submit"
                disabled={running || !prompt.trim()}
                className="inline-flex h-12 items-center gap-2 rounded-xl bg-brand px-5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
              >
                {running ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                Send
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
