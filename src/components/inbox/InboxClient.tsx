"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  Briefcase,
  Link2,
  Loader2,
  Mail,
  RefreshCw,
  Send,
  Sparkles,
  Unlink,
} from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/http/client";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { EmailCategoryBadge, PriorityBadge } from "@/components/ui/Badges";
import type { AgentDTO } from "@/types/agent";
import type {
  GmailConnectionDTO,
  GmailMessageDTO,
  JobScanSummary,
} from "@/types/gmail";

function extractEmailAddress(rawFrom: string): string {
  const match = rawFrom.match(/<([^>]+)>/);
  return (match ? match[1] : rawFrom).trim();
}

export function InboxClient() {
  const [connection, setConnection] = useState<GmailConnectionDTO | null>(null);
  const [messages, setMessages] = useState<GmailMessageDTO[]>([]);
  const [agents, setAgents] = useState<AgentDTO[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedAgentId, setSelectedAgentId] = useState<string>("");

  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [error, setError] = useState("");

  const [draftOpen, setDraftOpen] = useState(false);
  const [draftTo, setDraftTo] = useState("");
  const [draftSubject, setDraftSubject] = useState("");
  const [draftBody, setDraftBody] = useState("");
  const [sendImmediately, setSendImmediately] = useState(false);
  const [dispatching, setDispatching] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiFetch<{ connection: GmailConnectionDTO; messages: GmailMessageDTO[] }>(
        "/api/gmail/messages"
      ),
      apiFetch<{ agents: AgentDTO[] }>("/api/agents"),
    ])
      .then(([inboxData, agentsData]) => {
        if (!active) return;
        setConnection(inboxData.connection);
        setMessages(inboxData.messages);
        setAgents(agentsData.agents);
        if (inboxData.messages[0]) {
          setSelectedId((prev) => prev ?? inboxData.messages[0].id);
        }
        if (agentsData.agents[0]) {
          setSelectedAgentId((prev) => prev || agentsData.agents[0].id);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load inbox.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleConnectGmail() {
    setError("");
    try {
      const { url } = await apiFetch<{ url: string }>(
        "/api/auth/google/url?mode=connect_gmail"
      );
      window.location.href = url;
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Google OAuth is not configured on the server."
      );
    }
  }

  async function handleDisconnectGmail() {
    setError("");
    try {
      await apiFetch("/api/auth/google/disconnect", { method: "POST" });
      setConnection({ connected: false, status: "disconnected", scopes: [] });
      setStatusMessage("Gmail disconnected.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to disconnect Gmail.");
    }
  }

  async function handleSync() {
    setSyncing(true);
    setError("");
    setStatusMessage("");
    try {
      const data = await apiFetch<{
        messages: GmailMessageDTO[];
        jobScanSummary?: JobScanSummary;
      }>("/api/gmail/sync", {
        method: "POST",
        body: JSON.stringify({ maxResults: 15 }),
      });
      setMessages(data.messages);
      if (data.messages[0]) {
        setSelectedId(data.messages[0].id);
      }
      const jobNote = data.jobScanSummary?.detectedJobsCount
        ? ` Detected ${data.jobScanSummary.detectedJobsCount} job opening(s) (auto-sent: ${data.jobScanSummary.autoAppliedCount}, drafted: ${data.jobScanSummary.draftedCount}, queued: ${data.jobScanSummary.queuedCount}) — check Job Apply.`
        : "";
      setStatusMessage(`Synced ${data.messages.length} inbox messages.${jobNote}`);
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Failed to sync Gmail inbox."
      );
    } finally {
      setSyncing(false);
    }
  }

  const selectedEmail = messages.find((m) => m.id === selectedId) ?? null;

  async function handleAnalyzeEmail() {
    if (!selectedEmail) return;
    setAnalyzing(true);
    setError("");
    setStatusMessage("");
    try {
      const res = await apiFetch<{
        email: GmailMessageDTO;
        createdTasksCount: number;
      }>("/api/gmail/analyze", {
        method: "POST",
        body: JSON.stringify({
          emailId: selectedEmail.id,
          agentId: selectedAgentId || undefined,
          createTasks: true,
        }),
      });
      setMessages((prev) =>
        prev.map((m) => (m.id === res.email.id ? res.email : m))
      );
      setStatusMessage(
        `AI triage complete. Extracted ${res.createdTasksCount} task(s) to Tasks.`
      );
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "AI analysis failed."
      );
    } finally {
      setAnalyzing(false);
    }
  }

  function openReplyDialog() {
    if (!selectedEmail) return;
    setDraftTo(extractEmailAddress(selectedEmail.from));
    setDraftSubject(
      selectedEmail.subject.toLowerCase().startsWith("re:")
        ? selectedEmail.subject
        : `Re: ${selectedEmail.subject}`
    );
    setDraftBody(selectedEmail.suggestedReply ?? "");
    setSendImmediately(false);
    setDraftOpen(true);
  }

  async function handleDispatchDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setDispatching(true);
    setError("");
    try {
      const res = await apiFetch<{ id: string; mode: "sent" | "draft" }>(
        "/api/gmail/draft",
        {
          method: "POST",
          body: JSON.stringify({
            to: draftTo,
            subject: draftSubject,
            body: draftBody,
            threadId: selectedEmail?.threadId,
            sendImmediately,
          }),
        }
      );
      setDraftOpen(false);
      setStatusMessage(
        res.mode === "sent"
          ? "Reply sent via Gmail API."
          : "Draft saved in your Gmail account."
      );
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Failed to submit Gmail reply."
      );
    } finally {
      setDispatching(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Gmail AI Workspace</h1>
          <p className="mt-1 text-sm text-muted">
            {connection?.connected
              ? `Connected to ${connection.googleEmail}`
              : "Connect your Gmail account with Google OAuth 2.0 to sync and triage emails."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/jobs"
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm font-medium text-foreground hover:bg-surface-muted"
          >
            <Briefcase className="h-4 w-4 text-indigo-400" />
            Job Auto-Apply
          </Link>
          {connection?.connected ? (
            <>
              <button
                type="button"
                onClick={handleSync}
                disabled={syncing}
                className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
              >
                <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
                {syncing ? "Syncing…" : "Sync Inbox"}
              </button>
              <button
                type="button"
                onClick={handleDisconnectGmail}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm font-medium text-muted hover:text-foreground"
              >
                <Unlink className="h-4 w-4" />
                Disconnect
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={handleConnectGmail}
              className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
            >
              <Link2 className="h-4 w-4" />
              Connect Gmail via Google OAuth
            </button>
          )}
        </div>
      </div>

      <div aria-live="polite" className="space-y-2">
        {error ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-700 dark:text-rose-300"
          >
            {error}
          </div>
        ) : null}
        {statusMessage ? (
          <div
            role="status"
            className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-sm text-emerald-700 dark:text-emerald-300"
          >
            {statusMessage}
          </div>
        ) : null}
      </div>

      {loading ? (
        <div className="h-64 animate-pulse rounded-2xl border border-border bg-surface" />
      ) : messages.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-surface p-12 text-center">
          <Mail className="mx-auto h-9 w-9 text-muted" />
          <h2 className="mt-3 text-base font-semibold">No cached emails yet</h2>
          <p className="mt-1 text-sm text-muted">
            {connection?.connected
              ? "Click Sync Inbox to fetch your latest Gmail threads."
              : "Connect your Gmail account via Google OAuth 2.0 above, then sync your inbox."}
          </p>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
          <section
            aria-label="Inbox messages"
            className="max-h-[640px] overflow-y-auto rounded-2xl border border-border bg-surface divide-y divide-border"
          >
            {messages.map((msg) => (
              <button
                key={msg.id}
                type="button"
                onClick={() => setSelectedId(msg.id)}
                className={`w-full p-4 text-left transition ${
                  selectedId === msg.id
                    ? "bg-brand/10"
                    : "hover:bg-surface-muted/60"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-semibold">
                    {msg.from}
                  </span>
                  {msg.isUnread ? (
                    <span className="h-2 w-2 shrink-0 rounded-full bg-brand" />
                  ) : null}
                </div>
                <p className="mt-1 truncate text-sm font-medium">{msg.subject}</p>
                <p className="mt-1 line-clamp-2 text-xs text-muted">{msg.snippet}</p>
                {msg.aiCategory ? (
                  <div className="mt-2 flex items-center gap-1.5">
                    <EmailCategoryBadge category={msg.aiCategory} />
                    {msg.aiPriority ? <PriorityBadge priority={msg.aiPriority} /> : null}
                  </div>
                ) : null}
              </button>
            ))}
          </section>

          <section className="rounded-2xl border border-border bg-surface p-6">
            {selectedEmail ? (
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
                  <div className="min-w-0 flex-1">
                    <h2 className="text-lg font-semibold">{selectedEmail.subject}</h2>
                    <p className="mt-1 text-xs text-muted">
                      From: {selectedEmail.from} ·{" "}
                      {new Date(selectedEmail.receivedAt).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label htmlFor="triage-agent" className="sr-only">
                      Select triage agent
                    </label>
                    <select
                      id="triage-agent"
                      value={selectedAgentId}
                      onChange={(e) => setSelectedAgentId(e.target.value)}
                      className="rounded-xl border border-border bg-background px-3 py-2 text-xs"
                    >
                      {agents.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({a.provider})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleAnalyzeEmail}
                      disabled={analyzing}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3.5 py-2 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
                    >
                      {analyzing ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                      AI Triage
                    </button>
                    <button
                      type="button"
                      onClick={openReplyDialog}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3.5 py-2 text-xs font-semibold hover:bg-surface-muted"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Draft Reply
                    </button>
                  </div>
                </div>

                {selectedEmail.aiSummary ? (
                  <div className="rounded-xl border border-brand/30 bg-brand/5 p-4 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-brand">
                        AI Summary
                      </span>
                      {selectedEmail.aiCategory ? (
                        <EmailCategoryBadge category={selectedEmail.aiCategory} />
                      ) : null}
                      {selectedEmail.aiPriority ? (
                        <PriorityBadge priority={selectedEmail.aiPriority} />
                      ) : null}
                    </div>
                    <p className="text-sm leading-relaxed">{selectedEmail.aiSummary}</p>
                    {selectedEmail.suggestedReply ? (
                      <div className="border-t border-border/60 pt-2">
                        <p className="text-xs font-semibold text-muted">
                          Suggested Reply
                        </p>
                        <p className="mt-1 text-xs leading-relaxed whitespace-pre-wrap text-muted">
                          {selectedEmail.suggestedReply}
                        </p>
                      </div>
                    ) : null}
                  </div>
                ) : null}

                <div className="max-h-[340px] overflow-y-auto whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">
                  {selectedEmail.bodyText || selectedEmail.snippet}
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted">Select an email to inspect.</p>
            )}
          </section>
        </div>
      )}

      <ModalDialog
        open={draftOpen}
        onClose={() => setDraftOpen(false)}
        title="Compose Gmail Reply"
        description="Save a draft to Gmail or send immediately via the Gmail API."
      >
        <form onSubmit={handleDispatchDraft} className="space-y-4">
          <div>
            <label htmlFor="draft-to" className="block text-sm font-medium">
              To <span aria-hidden="true">*</span>
            </label>
            <input
              id="draft-to"
              type="email"
              required
              value={draftTo}
              onChange={(e) => setDraftTo(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="draft-subject" className="block text-sm font-medium">
              Subject <span aria-hidden="true">*</span>
            </label>
            <input
              id="draft-subject"
              required
              value={draftSubject}
              onChange={(e) => setDraftSubject(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="draft-body" className="block text-sm font-medium">
              Message <span aria-hidden="true">*</span>
            </label>
            <textarea
              id="draft-body"
              rows={6}
              required
              value={draftBody}
              onChange={(e) => setDraftBody(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
            />
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={sendImmediately}
              onChange={(e) => setSendImmediately(e.target.checked)}
            />
            Send immediately (uncheck to save as Gmail draft)
          </label>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setDraftOpen(false)}
              className="rounded-xl border border-border px-4 py-2 text-sm font-medium hover:bg-surface-muted"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={dispatching}
              className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {dispatching ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {sendImmediately ? "Send Email" : "Save Gmail Draft"}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
