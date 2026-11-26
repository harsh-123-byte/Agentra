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
  Bot,
  ChevronDown,
  ChevronRight,
  Cpu,
  Loader2,
  MessageSquarePlus,
  Send,
  Trash2,
  User,
} from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/http/client";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Textarea } from "@/components/ui/FormControls";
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
        setActiveConv(convRes.conversations[0] ?? null);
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
      // Refresh latest execution so failed backend trace is visible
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
      toast({ title: "Conversation deleted", tone: "success" });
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
        title={`${agent.name} — Playground`}
        description={agent.description}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={agent.isActive ? "emerald" : "neutral"}>
              {agent.isActive ? "Active" : "Inactive"}
            </Badge>
            <Badge tone="indigo">
              <Cpu className="h-3 w-3" />
              {agent.llmConfigName || agent.modelName}
            </Badge>
            <Badge tone={running ? "amber" : latestExecution?.status === "failed" ? "rose" : "neutral"}>
              {running
                ? "Running"
                : latestExecution
                  ? `Last run: ${latestExecution.status}`
                  : "Idle"}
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
          className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-300"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">Execution Error</p>
            <p className="mt-0.5">{error}</p>
          </div>
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[220px_1fr_290px]">
        {/* Saved Threads */}
        <aside className="rounded-xl border border-border bg-surface p-3.5">
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted">
            Conversations
          </h2>
          {conversations.length === 0 ? (
            <p className="mt-3 text-xs text-muted">
              No conversations yet. Send an instruction to start.
            </p>
          ) : (
            <ul className="mt-2.5 space-y-1">
              {conversations.map((conv) => (
                <li key={conv.id} className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setActiveConv(conv)}
                    className={`min-w-0 flex-1 truncate rounded-lg px-2.5 py-2 text-left text-xs font-medium transition ${
                      activeConv?.id === conv.id
                        ? "bg-surface-muted text-foreground"
                        : "text-muted hover:bg-surface-muted/50 hover:text-foreground"
                    }`}
                  >
                    {conv.title}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteConversation(conv.id)}
                    aria-label="Delete thread"
                    className="rounded p-1 text-muted hover:text-rose-400"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>

        {/* Main Chat Area */}
        <section className="flex min-h-[560px] flex-col rounded-xl border border-border bg-surface">
          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {!activeConv || activeConv.messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center py-14 text-center">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-surface-muted text-indigo-400">
                  <Bot className="h-5 w-5" />
                </div>
                <p className="mt-3 text-sm font-semibold">Ready to run {agent.name}</p>
                <p className="mt-1 max-w-md text-xs text-muted">
                  Enter an instruction below. The backend will load assigned memory, apply
                  skills, invoke connected tools if needed, and trace every step.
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
                      <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-muted text-indigo-400">
                        <Bot className="h-3.5 w-3.5" />
                      </span>
                    ) : null}
                    <div
                      className={`max-w-[85%] rounded-xl px-4 py-3 text-sm ${
                        isUser
                          ? "bg-brand text-white"
                          : "border border-border bg-background"
                      }`}
                    >
                      {isUser ? (
                        <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                      ) : (
                        <MarkdownRenderer content={msg.content} />
                      )}
                      {!isUser && msg.model ? (
                        <p className="mt-2 border-t border-border/60 pt-1.5 text-[11px] text-muted">
                          {msg.provider} · {msg.model}
                          {msg.latencyMs ? ` · ${msg.latencyMs}ms` : ""}
                          {msg.tokensUsed ? ` · ${msg.tokensUsed} tokens` : ""}
                        </p>
                      ) : null}
                    </div>
                    {isUser ? (
                      <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-muted text-muted">
                        <User className="h-3.5 w-3.5" />
                      </span>
                    ) : null}
                  </div>
                );
              })
            )}

            {running ? (
              <div className="flex items-center gap-2.5 text-xs text-muted">
                <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
                Executing agent pipeline…
              </div>
            ) : null}
          </div>

          <form onSubmit={handleFormSubmit} className="border-t border-border p-4">
            <label htmlFor="playground-input" className="sr-only">
              User instruction
            </label>
            <Textarea
              id="playground-input"
              rows={3}
              disabled={running}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Write an instruction for this agent… (Enter to run, Shift+Enter for new line)"
              className="resize-none"
            />
            <div className="mt-2.5 flex items-center justify-between">
              <span className="text-[11px] text-muted">
                Press Enter to run · Shift+Enter for newline
              </span>
              <Button
                type="submit"
                loading={running}
                disabled={!prompt.trim() || !agent.isActive}
              >
                <Send className="h-3.5 w-3.5" />
                {running ? "Executing…" : "Run"}
              </Button>
            </div>
          </form>
        </section>

        {/* Execution Activity & Details Panel */}
        <aside className="space-y-4">
          <div className="rounded-xl border border-border bg-surface p-4">
            <button
              type="button"
              onClick={() => setActivityExpanded((prev) => !prev)}
              aria-expanded={activityExpanded}
              className="flex w-full items-center justify-between text-xs font-semibold text-foreground"
            >
              <span>Execution Activity</span>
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
                    No execution trace yet. Run the agent to inspect backend activity.
                  </p>
                ) : (
                  <ol className="space-y-2 border-l border-border pl-3">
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

          <div className="rounded-xl border border-border bg-surface p-4">
            <h2 className="text-xs font-semibold text-foreground">Execution Details</h2>
            {!latestExecution ? (
              <p className="mt-2 text-xs text-muted">
                Details for the most recent execution appear here.
              </p>
            ) : (
              <dl className="mt-3 space-y-2.5 text-xs">
                <div>
                  <dt className="text-muted">Execution ID</dt>
                  <dd className="mt-0.5 truncate font-mono text-[11px]">
                    {latestExecution.id}
                  </dd>
                </div>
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
                  <dt className="text-muted">LLM Used</dt>
                  <dd className="mt-0.5 font-mono text-[11px]">
                    {latestExecution.provider} / {latestExecution.modelName}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">Tools Executed</dt>
                  <dd className="mt-1 space-y-1">
                    {latestExecution.toolCalls.length === 0 ? (
                      <span className="text-muted">None</span>
                    ) : (
                      latestExecution.toolCalls.map((tc, i) => (
                        <div
                          key={i}
                          className="rounded border border-border bg-background p-2 text-[11px]"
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
                    className="text-xs font-medium text-indigo-400 hover:underline"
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
