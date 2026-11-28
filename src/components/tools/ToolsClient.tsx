"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ExternalLink,
  Mail,
  Settings2,
  ShieldAlert,
  Unlink,
  X,
} from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/http/client";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageCardsSkeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import type { ToolIntegrationDTO, ToolIntegrationState } from "@/types/agent";

const STATE_BADGE: Record<
  ToolIntegrationState,
  { label: string; tone: BadgeTone }
> = {
  connected: { label: "Connected", tone: "emerald" },
  not_connected: { label: "Not Connected", tone: "neutral" },
  configuration_required: { label: "Configuration Required", tone: "amber" },
  failed: { label: "Connection Failed", tone: "rose" },
};

export function ToolsClient() {
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const [tools, setTools] = useState<ToolIntegrationDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [connectingId, setConnectingId] = useState<string | null>(null);
  const [detailTool, setDetailTool] = useState<ToolIntegrationDTO | null>(null);
  const [disconnectTarget, setDisconnectTarget] =
    useState<ToolIntegrationDTO | null>(null);
  const [disconnecting, setDisconnecting] = useState(false);

  async function refreshTools() {
    const res = await apiFetch<{ tools: ToolIntegrationDTO[] }>("/api/tools");
    setTools(res.tools);
    if (detailTool) {
      const updated = res.tools.find((t) => t.id === detailTool.id) ?? null;
      setDetailTool(updated);
    }
  }

  useEffect(() => {
    let active = true;
    apiFetch<{ tools: ToolIntegrationDTO[] }>("/api/tools")
      .then((res) => {
        if (active) setTools(res.tools);
      })
      .catch((err) => {
        if (active) {
          toast({
            title: "Failed to load tools",
            description: err instanceof Error ? err.message : "Error loading tools.",
            tone: "error",
          });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [toast]);

  useEffect(() => {
    const gmailStatus = searchParams.get("gmail");
    const gmailErr = searchParams.get("gmail_error");
    if (gmailStatus === "connected") {
      toast({
        title: "Gmail connected",
        description: "Your read-only Gmail integration is now active.",
        tone: "success",
      });
    } else if (gmailErr) {
      toast({
        title: "Gmail connection failed",
        description: `Google returned: ${gmailErr}`,
        tone: "error",
      });
    }
  }, [searchParams, toast]);

  async function handleConnectGmail(tool: ToolIntegrationDTO) {
    setConnectingId(tool.id);
    try {
      const { url } = await apiFetch<{ url: string }>(
        "/api/auth/google/url?mode=connect_gmail"
      );
      window.location.assign(url);
    } catch (err) {
      setConnectingId(null);
      toast({
        title: "Unable to connect Gmail",
        description:
          err instanceof ApiClientError
            ? err.message
            : "Google OAuth credentials are not configured.",
        tone: "error",
      });
    }
  }

  async function handleDisconnectConfirm() {
    if (!disconnectTarget) return;
    setDisconnecting(true);
    try {
      await apiFetch("/api/auth/google/disconnect", { method: "POST" });
      await refreshTools();
      toast({ title: "Gmail disconnected", tone: "success" });
      setDisconnectTarget(null);
    } catch (err) {
      toast({
        title: "Disconnect failed",
        description: err instanceof Error ? err.message : "Could not disconnect.",
        tone: "error",
      });
    } finally {
      setDisconnecting(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tools"
        description="Connect external integrations that your AI agents can invoke during executions."
      />

      {loading ? (
        <PageCardsSkeleton count={2} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {tools.map((tool) => {
            const isConnecting = connectingId === tool.id;
            const badge = isConnecting
              ? { label: "Connecting…", tone: "sky" as BadgeTone }
              : STATE_BADGE[tool.state];

            return (
              <Card key={tool.id}>
                <CardContent className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-surface-muted text-brand-accent">
                        <Mail className="h-5 w-5" />
                      </span>
                      <div>
                        <div className="flex items-center gap-2">
                          <h2 className="text-sm font-semibold">{tool.name}</h2>
                          <Badge tone={tool.readOnly ? "neutral" : "teal"}>
                            {tool.readOnly ? "Read-only" : "Read & Send"}
                          </Badge>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-muted">
                          {tool.description}
                        </p>
                      </div>
                    </div>
                    <Badge tone={badge.tone}>{badge.label}</Badge>
                  </div>

                  {tool.connectedEmail ? (
                    <div className="flex items-center gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-3 py-2 text-xs text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      Connected as <span className="font-medium">{tool.connectedEmail}</span>
                    </div>
                  ) : null}

                  {tool.error ? (
                    <div className="flex items-start gap-2 rounded-lg border border-amber-500/25 bg-amber-500/5 px-3 py-2 text-xs text-amber-200">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{tool.error}</span>
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3.5">
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setDetailTool(tool)}
                      >
                        <Settings2 className="h-3.5 w-3.5" />
                        Configure
                      </Button>
                      {tool.state === "connected" ? (
                        <>
                          <Link href="/inbox">
                            <Button size="sm" variant="ghost">
                              Open Inbox <ExternalLink className="h-3 w-3" />
                            </Button>
                          </Link>
                          <Link href="/jobs">
                            <Button size="sm" variant="ghost">
                              Job Auto-Apply <ExternalLink className="h-3 w-3" />
                            </Button>
                          </Link>
                        </>
                      ) : null}
                    </div>

                    <div className="flex items-center gap-2">
                      {tool.state === "connected" && tool.readOnly ? (
                        <Button
                          size="sm"
                          loading={isConnecting}
                          onClick={() => void handleConnectGmail(tool)}
                        >
                          Reconnect (Enable Send)
                        </Button>
                      ) : null}
                      {tool.state === "connected" ? (
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => setDisconnectTarget(tool)}
                        >
                          <Unlink className="h-3.5 w-3.5" />
                          Disconnect
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          loading={isConnecting}
                          onClick={() => void handleConnectGmail(tool)}
                        >
                          Connect Gmail
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <ModalDialog
        open={Boolean(detailTool)}
        onClose={() => setDetailTool(null)}
        title={detailTool ? `${detailTool.name} Integration` : "Integration"}
        description="Permissions, supported capabilities, and OAuth status."
        maxWidthClass="max-w-xl"
      >
        {detailTool ? (
          <div className="space-y-5">
            <div className="flex items-center justify-between rounded-xl border border-border bg-background p-4">
              <div className="flex items-center gap-3">
                <Mail className="h-5 w-5 text-brand-accent" />
                <div>
                  <p className="text-sm font-semibold">{detailTool.name}</p>
                  <p className="text-xs text-muted">
                    {detailTool.connectedEmail ?? "No Google account linked"}
                  </p>
                </div>
              </div>
              <Badge tone={STATE_BADGE[detailTool.state].tone}>
                {STATE_BADGE[detailTool.state].label}
              </Badge>
            </div>

            <div className="rounded-xl border border-brand/30 bg-brand/10 p-3.5 text-xs text-foreground">
              <p className="flex items-center gap-1.5 font-semibold text-brand-accent">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                {detailTool.readOnly
                  ? "Read-Only Access Active"
                  : "Read, Draft & Job Auto-Apply Permissions Active"}
              </p>
              <p className="mt-1 text-muted">
                {detailTool.readOnly
                  ? "This Gmail connection currently has read-only scope. Reconnect Gmail to enable drafting and sending tailored job applications."
                  : "Agentra can read inbox threads, detect matching job openings against your Candidate Profile, save Gmail drafts, and send applications when authorized."}
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-border bg-background p-4">
                <h3 className="text-xs font-semibold text-emerald-400">
                  Supported Capabilities
                </h3>
                <ul className="mt-2.5 space-y-1.5 text-xs text-foreground/90">
                  {detailTool.supportedCapabilities.map((cap) => (
                    <li key={cap} className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      {cap}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-border bg-background p-4">
                <h3 className="text-xs font-semibold text-rose-400">
                  Unsupported Actions
                </h3>
                <ul className="mt-2.5 space-y-1.5 text-xs text-muted">
                  {detailTool.unsupportedCapabilities.map((cap) => (
                    <li key={cap} className="flex items-center gap-2">
                      <X className="h-3.5 w-3.5 text-rose-400" />
                      {cap}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {detailTool.error ? (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                {detailTool.error}
              </div>
            ) : null}

            <div className="flex justify-end gap-2.5 border-t border-border pt-4">
              <Button variant="outline" onClick={() => setDetailTool(null)}>
                Close
              </Button>
              {detailTool.state === "connected" ? (
                <Button
                  variant="danger"
                  onClick={() => {
                    const t = detailTool;
                    setDetailTool(null);
                    setDisconnectTarget(t);
                  }}
                >
                  Disconnect Gmail
                </Button>
              ) : (
                <Button
                  loading={connectingId === detailTool.id}
                  onClick={() => void handleConnectGmail(detailTool)}
                >
                  Connect Gmail
                </Button>
              )}
            </div>
          </div>
        ) : null}
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(disconnectTarget)}
        onClose={() => setDisconnectTarget(null)}
        onConfirm={handleDisconnectConfirm}
        loading={disconnecting}
        title="Disconnect Gmail"
        description="Revoke stored Gmail access for this workspace? Agents with the Gmail tool will no longer read your inbox."
        confirmLabel="Disconnect Gmail"
      />
    </div>
  );
}
