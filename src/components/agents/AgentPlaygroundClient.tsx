"use client";

import {
  useEffect,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlignLeft,
  ArrowUp,
  Bot,
  ChevronDown,
  ChevronRight,
  Cpu,
  Layers,
  Loader2,
  MessageSquarePlus,
  Trash2,
} from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/http/client";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { MarkdownRenderer } from "@/components/ui/MarkdownRenderer";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import type { AgentDTO, ConversationDTO, ExecutionDTO } from "@/types/agent";

export function AgentPlaygroundClient({ agentId }: { agentId: string }) {
  const { toast } = useToast();

  const [agent, setAgent] = useState<AgentDTO | null>(null);
  const [conversations, setConversations] = useState<ConversationDTO[]>([]);
  const [activeConv, setActiveConv] = useState<ConversationDTO | null>(null);
  const [latestExecution, setLatestExecution] = useState<ExecutionDTO | null>(null);
  const [activityExpanded, setActivityExpanded] = useState(true);

  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const initialQ =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("q")
        : null;

    Promise.all([
      apiFetch<{ agent: AgentDTO }>(`/api/agents/${agentId}`),
      apiFetch<{ conversations: ConversationDTO[] }>(
        `/api/conversations?agentId=${encodeURIComponent(agentId)}`
      ),
      apiFetch<{ executions: ExecutionDTO[] }>(
        `/api/executions?agentId=${encodeURIComponent(agentId)}`
      ),
    ])
      .then(([agentRes, convRes, execRes]) => {
        if (!active) return;
        setAgent(agentRes.agent);
        setConversations(convRes.conversations);
        if (initialQ) {
          setPrompt(initialQ);
          setActiveConv(null);
        } else {
          setActiveConv(convRes.conversations[0] ?? null);
        }
        setLatestExecution(execRes.executions[0] ?? null);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load playground.");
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

    try {
      const res = await apiFetch<{
        conversation: ConversationDTO;
        execution: ExecutionDTO;
        reply: string;
      }>(`/api/agents/${agent.id}/run`, {
        method: "POST",
        body: JSON.stringify({
          prompt: prompt.trim(),
          conversationId: activeConv?.id,
        }),
      });

      setPrompt("");
      setActiveConv(res.conversation);
      setLatestExecution(res.execution);
      setConversations((prev) => {
        const exists = prev.some((c) => c.id === res.conversation.id);
        return exists
          ? prev.map((c) => (c.id === res.conversation.id ? res.conversation : c))
          : [res.conversation, ...prev];
      });
    } catch (err) {
      const message =
        err instanceof ApiClientError ? err.message : "Agent execution failed.";
      setError(message);
      toast({ title: "Execution failed", description: message, tone: "error" });
      apiFetch<{ executions: ExecutionDTO[] }>(
        `/api/executions?agentId=${encodeURIComponent(agent.id)}`
      )
        .then((execRes) => {
          if (execRes.executions[0]) setLatestExecution(execRes.executions[0]);
        })
        .catch(() => null);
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
      if (activeConv?.id === convId) setActiveConv(null);
      toast({ title: "Thread deleted", tone: "success" });
    } catch (err) {
      toast({
        title: "Delete failed",
        description: err instanceof Error ? err.message : "Failed to delete thread.",
        tone: "error",
      });
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-16" />
        <Skeleton className="h-[520px]" />
      </div>
    );
  }

  if (!agent) {
    return (
      <EmptyState
        icon={Bot}
        title="Agent not found"
        description={error || "Unable to open playground for this agent."}
        action={
          <Link href="/agents">
            <Button variant="outline">Back to Agents</Button>
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumbs={[
          { label: "Agents", href: "/agents" },
          { label: agent.name, href: `/agents/${agent.id}` },
          { label: "Playground" },
        ]}
        title={agent.name}
        description={agent.description}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={agent.isActive ? "emerald" : "neutral"}>
              {agent.isActive ? "Active" : "Inactive"}
            </Badge>
            <Badge tone="teal">
              <Cpu className="h-3 w-3" />
              {agent.llmConfigName || agent.modelName}
            </Badge>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setActiveConv(null)}
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
              New Thread
            </Button>
          </div>
        }
      />

      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-500 dark:text-rose-300"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">Execution Error</p>
            <p className="mt-0.5">{error}</p>
          </div>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[200px_1fr_270px]">
        {/* Left: Saved Threads */}
        <aside className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-[11px] font-medium uppercase tracking-wider text-muted">
              Threads
            </h2>
            <span className="text-[11px] text-muted tabular-nums">
              {conversations.length}
            </span>
          </div>
          {conversations.length === 0 ? (
            <p className="px-1 text-xs text-muted">
              No saved threads yet.
            </p>
          ) : (
            <ul className="space-y-0.5">
              {conversations.map((conv) => (
                <li key={conv.id} className="group flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setActiveConv(conv)}
                    className={`min-w-0 flex-1 truncate rounded-lg px-2.5 py-2 text-left text-xs transition ${
                      activeConv?.id === conv.id
                        ? "bg-surface-muted font-medium text-foreground"
                        : "text-muted hover:bg-surface-muted/50 hover:text-foreground"
                    }`}
                  >
                    {conv.title}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteConversation(conv.id)}
                    aria-label="Delete thread"
                    className="rounded p-1 text-muted opacity-0 transition group-hover:opacity-100 hover:text-rose-400 focus:opacity-100"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>

        {/* Center: Perplexity-Style Research Thread & Composer */}
        <section className="flex min-h-[580px] flex-col justify-between">
          <div className="flex-1 space-y-6 pb-6">
            {!activeConv || activeConv.messages.length === 0 ? (
              <div className="flex h-full min-h-[340px] flex-col items-center justify-center px-4 text-center">
                <h2 className="font-serif text-2xl font-normal tracking-tight text-foreground sm:text-3xl">
                  Ask {agent.name} anything
                </h2>
                <p className="mt-2 max-w-md text-xs leading-relaxed text-muted">
                  Equipped with {agent.memoryIds.length} memory block(s),{" "}
                  {agent.skillIds.length} skill(s), and{" "}
                  {agent.tools.length > 0 ? agent.tools.join(", ") : "no external tools"}.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  {[
                    "Summarize recent inbox priorities",
                    "List action items from my latest emails",
                    "Explain your active skills and rules",
                  ].map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => setPrompt(sample)}
                      className="rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs text-muted transition hover:border-brand-accent/50 hover:text-foreground"
                    >
                      {sample}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              activeConv.messages.map((msg, index) => {
                const isUser = msg.role === "user";
                if (isUser) {
                  return (
                    <div
                      key={msg.id}
                      className={index > 0 ? "border-t border-border pt-6" : ""}
                    >
                      <h2 className="font-serif text-xl font-normal tracking-tight text-foreground sm:text-2xl">
                        {msg.content}
                      </h2>
                    </div>
                  );
                }

                return (
                  <article key={msg.id} className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted">
                      <span className="inline-flex items-center gap-1 rounded-full border border-border bg-surface px-2.5 py-0.5 text-foreground/85">
                        <AlignLeft className="h-3 w-3 text-brand-accent" />
                        Answer
                      </span>
                      {msg.model ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-border bg-surface px-2.5 py-0.5 font-mono">
                          {msg.provider} · {msg.model}
                        </span>
                      ) : null}
                      {msg.latencyMs ? (
                        <span className="rounded-full border border-border bg-surface px-2.5 py-0.5 tabular-nums">
                          {msg.latencyMs}ms
                        </span>
                      ) : null}
                      {msg.tokensUsed ? (
                        <span className="rounded-full border border-border bg-surface px-2.5 py-0.5 tabular-nums">
                          {msg.tokensUsed} tokens
                        </span>
                      ) : null}
                    </div>

                    <div className="text-[15px] leading-7 text-foreground/95">
                      <MarkdownRenderer content={msg.content} />
                    </div>
                  </article>
                );
              })
            )}

            {running ? (
              <div className="flex items-center gap-2.5 border-t border-border pt-5 text-xs text-muted">
                <Loader2 className="h-4 w-4 animate-spin text-brand-accent" />
                Running agent pipeline…
              </div>
            ) : null}
          </div>

          {/* Floating Perplexity Prompt Box */}
          <form
            onSubmit={handleFormSubmit}
            className="sticky bottom-4 rounded-2xl border border-border bg-surface p-3.5 transition focus-within:border-brand-accent/70"
          >
            <label htmlFor="playground-input" className="sr-only">
              Ask follow-up
            </label>
            <textarea
              id="playground-input"
              rows={2}
              disabled={running}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                activeConv?.messages.length
                  ? "Ask a follow-up…"
                  : `Ask ${agent.name}…`
              }
              className="w-full resize-none bg-transparent text-sm text-foreground placeholder:text-muted/70 focus:outline-none"
            />
            <div className="mt-2.5 flex items-center justify-between gap-3 border-t border-border/70 pt-2.5">
              <div className="flex items-center gap-2 text-[11px] text-muted">
                <span className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2.5 py-0.5 font-mono">
                  <Layers className="h-3 w-3 text-brand-accent" />
                  {agent.modelName}
                </span>
                <span className="hidden sm:inline">Enter to run · Shift+Enter for newline</span>
              </div>
              <button
                type="submit"
                disabled={running || !prompt.trim() || !agent.isActive}
                aria-label="Send instruction"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-brand text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {running ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ArrowUp className="h-4 w-4" />
                )}
              </button>
            </div>
          </form>
        </section>

        {/* Right: Quiet Execution Trace Inspector */}
        <aside className="space-y-4">
          <div className="rounded-2xl border border-border bg-surface p-4">
            <button
              type="button"
              onClick={() => setActivityExpanded((prev) => !prev)}
              aria-expanded={activityExpanded}
              className="flex w-full items-center justify-between text-xs font-semibold text-foreground"
            >
              <span>Pipeline Steps</span>
              {activityExpanded ? (
                <ChevronDown className="h-4 w-4 text-muted" />
              ) : (
                <ChevronRight className="h-4 w-4 text-muted" />
              )}
            </button>

            {activityExpanded ? (
              <div className="mt-3 space-y-2.5">
                {!latestExecution || latestExecution.steps.length === 0 ? (
                  <p className="text-xs text-muted">
                    Run the agent to inspect backend steps.
                  </p>
                ) : (
                  <ol className="space-y-2.5 border-l border-border pl-3">
                    {latestExecution.steps.map((st, idx) => (
                      <li key={idx} className="text-xs">
                        <p className="font-medium text-foreground">{st.step}</p>
                        <p className="text-[11px] text-muted">{st.detail}</p>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            ) : null}
          </div>

          <div className="rounded-2xl border border-border bg-surface p-4">
            <h2 className="text-xs font-semibold text-foreground">Run Telemetry</h2>
            {!latestExecution ? (
              <p className="mt-2 text-xs text-muted">
                Telemetry for the latest execution appears here.
              </p>
            ) : (
              <dl className="mt-3 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <dt className="text-muted">Status</dt>
                  <dd>
                    <Badge
                      tone={
                        latestExecution.status === "success"
                          ? "emerald"
                          : latestExecution.status === "failed"
                            ? "rose"
                            : "amber"
                      }
                    >
                      {latestExecution.status}
                    </Badge>
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-muted">Duration</dt>
                  <dd className="tabular-nums">{latestExecution.durationMs}ms</dd>
                </div>
                <div>
                  <dt className="text-muted">Model</dt>
                  <dd className="mt-0.5 font-mono text-[11px]">
                    {latestExecution.provider} / {latestExecution.modelName}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">Tools Invoked</dt>
                  <dd className="mt-1 space-y-1">
                    {latestExecution.toolCalls.length === 0 ? (
                      <span className="text-muted">None</span>
                    ) : (
                      latestExecution.toolCalls.map((tc, i) => (
                        <div
                          key={i}
                          className="rounded-xl border border-border bg-background p-2.5 text-[11px]"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono font-medium">{tc.tool}</span>
                            <Badge
                              tone={
                                tc.status === "success"
                                  ? "emerald"
                                  : tc.status === "failed"
                                    ? "rose"
                                    : "neutral"
                              }
                            >
                              {tc.status}
                            </Badge>
                          </div>
                          <p className="mt-1 text-muted">{tc.outputSummary}</p>
                        </div>
                      ))
                    )}
                  </dd>
                </div>
                <div className="pt-1">
                  <Link
                    href={`/executions/${latestExecution.id}`}
                    className="text-xs font-medium text-brand-accent hover:underline"
                  >
                    Open full execution log →
                  </Link>
                </div>
              </dl>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
