"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Activity, AlertCircle, Cpu, Play } from "lucide-react";
import { apiFetch } from "@/lib/http/client";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { MarkdownRenderer } from "@/components/ui/MarkdownRenderer";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import type { ExecutionDTO } from "@/types/agent";

export function ExecutionDetailClient({ executionId }: { executionId: string }) {
  const [execution, setExecution] = useState<ExecutionDTO | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    apiFetch<{ execution: ExecutionDTO }>(`/api/executions/${executionId}`)
      .then((res) => {
        if (active) setExecution(res.execution);
      })
      .catch(() => null)
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [executionId]);

  if (loading) return <Skeleton className="h-72" />;

  if (!execution) {
    return (
      <EmptyState
        icon={Activity}
        title="Execution not found"
        description="This execution log does not exist or could not be loaded."
        action={
          <Link href="/executions">
            <Button variant="outline">Back to Executions</Button>
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Executions", href: "/executions" },
          { label: execution.id },
        ]}
        title={`${execution.agentName} Execution`}
        description={`Executed ${new Date(execution.createdAt).toLocaleString()}`}
        action={
          <div className="flex items-center gap-2">
            <Badge
              tone={
                execution.status === "success"
                  ? "emerald"
                  : execution.status === "failed"
                    ? "rose"
                    : "amber"
              }
            >
              {execution.status}
            </Badge>
            <Link href={`/agents/${execution.agentId}/playground`}>
              <Button size="sm">
                <Play className="h-3.5 w-3.5" />
                Open Playground
              </Button>
            </Link>
          </div>
        }
      />

      {execution.error ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-300"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">Execution Error</p>
            <p className="mt-0.5">{execution.error}</p>
          </div>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Original User Instruction</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="whitespace-pre-wrap text-sm leading-relaxed">
                {execution.instruction}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Final Response</CardTitle>
            </CardHeader>
            <CardContent>
              {execution.finalResponse ? (
                <MarkdownRenderer content={execution.finalResponse} />
              ) : (
                <p className="text-xs text-muted">No response was generated.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Tool Calls &amp; Results</CardTitle>
              <CardDescription>
                Actual tools invoked by the backend during this run.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {execution.toolCalls.length === 0 ? (
                <p className="text-xs text-muted">No external tools were invoked.</p>
              ) : (
                <div className="space-y-3">
                  {execution.toolCalls.map((tc, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-border bg-background p-3.5 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-semibold">{tc.tool}</span>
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
                      <p className="mt-1.5 text-muted">
                        <strong>Input:</strong> <span className="font-mono">{tc.input}</span>
                      </p>
                      <p className="mt-1 text-foreground/90">
                        <strong>Result:</strong> {tc.outputSummary}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <aside className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Execution Metadata</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="space-y-3 text-xs">
                <div>
                  <dt className="text-muted">Agent</dt>
                  <dd className="mt-0.5 font-medium">
                    <Link
                      href={`/agents/${execution.agentId}`}
                      className="text-brand-accent hover:underline"
                    >
                      {execution.agentName}
                    </Link>
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">LLM Used</dt>
                  <dd className="mt-0.5 flex items-center gap-1.5 font-mono text-[11px]">
                    <Cpu className="h-3.5 w-3.5 text-brand-accent" />
                    {execution.llmConfigName
                      ? `${execution.llmConfigName} (${execution.modelName})`
                      : `${execution.provider} / ${execution.modelName}`}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-muted">Duration</dt>
                  <dd className="tabular-nums">{execution.durationMs}ms</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-muted">Tokens Used</dt>
                  <dd className="tabular-nums">{execution.tokensUsed}</dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Execution Trace</CardTitle>
            </CardHeader>
            <CardContent>
              {execution.steps.length === 0 ? (
                <p className="text-xs text-muted">No trace steps recorded.</p>
              ) : (
                <ol className="space-y-2.5 border-l border-border pl-3">
                  {execution.steps.map((st, idx) => (
                    <li key={idx} className="text-xs">
                      <p className="font-medium">{st.step}</p>
                      <p className="text-[11px] text-muted">{st.detail}</p>
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
