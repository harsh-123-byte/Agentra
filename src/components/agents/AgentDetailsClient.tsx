"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  BookOpen,
  Brain,
  Cpu,
  Pencil,
  Play,
  Wrench,
} from "lucide-react";
import { apiFetch } from "@/lib/http/client";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { DataTable } from "@/components/ui/Table";
import { TabPanel, Tabs } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/Toast";
import { AgentFormModal } from "./AgentFormModal";
import type { AgentDTO, ExecutionDTO, MemoryDTO, SkillDTO } from "@/types/agent";

export function AgentDetailsClient({ agentId }: { agentId: string }) {
  const { toast } = useToast();
  const [agent, setAgent] = useState<AgentDTO | null>(null);
  const [memories, setMemories] = useState<MemoryDTO[]>([]);
  const [skills, setSkills] = useState<SkillDTO[]>([]);
  const [executions, setExecutions] = useState<ExecutionDTO[]>([]);
  const [activeTab, setActiveTab] = useState("overview");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editOpen, setEditOpen] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiFetch<{ agent: AgentDTO }>(`/api/agents/${agentId}`),
      apiFetch<{ memories: MemoryDTO[] }>("/api/memories"),
      apiFetch<{ skills: SkillDTO[] }>("/api/skills"),
      apiFetch<{ executions: ExecutionDTO[] }>(
        `/api/executions?agentId=${encodeURIComponent(agentId)}`
      ),
    ])
      .then(([agentRes, memRes, skillRes, execRes]) => {
        if (!active) return;
        setAgent(agentRes.agent);
        setMemories(memRes.memories);
        setSkills(skillRes.skills);
        setExecutions(execRes.executions);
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

  async function handleToggleActive() {
    if (!agent) return;
    try {
      const { agent: updated } = await apiFetch<{ agent: AgentDTO }>(
        `/api/agents/${agent.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ isActive: !agent.isActive }),
        }
      );
      setAgent(updated);
      toast({
        title: updated.isActive ? "Agent activated" : "Agent deactivated",
        tone: "success",
      });
    } catch (err) {
      toast({
        title: "Update failed",
        description: err instanceof Error ? err.message : "Failed to update status.",
        tone: "error",
      });
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-16" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (!agent) {
    return (
      <EmptyState
        icon={Activity}
        title="Agent not found"
        description={error || "This agent could not be loaded."}
        action={
          <Link href="/agents">
            <Button variant="outline">Back to Agents</Button>
          </Link>
        }
      />
    );
  }

  const assignedMemories = memories.filter((m) => agent.memoryIds.includes(m.id));
  const assignedSkills = skills.filter((s) => agent.skillIds.includes(s.id));

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Agents", href: "/agents" },
          { label: agent.name },
        ]}
        title={agent.name}
        description={agent.description}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={agent.isActive ? "emerald" : "neutral"}>
              {agent.isActive ? "Active" : "Inactive"}
            </Badge>
            <Button variant="outline" onClick={() => void handleToggleActive()}>
              {agent.isActive ? "Deactivate" : "Activate"}
            </Button>
            <Button variant="outline" onClick={() => setEditOpen(true)}>
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </Button>
            <Link href={`/agents/${agent.id}/playground`}>
              <Button>
                <Play className="h-3.5 w-3.5" />
                Run Agent
              </Button>
            </Link>
          </div>
        }
      />

      <Tabs
        ariaLabel="Agent sections"
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: "overview", label: "Overview" },
          { id: "configuration", label: "Configuration" },
          { id: "executions", label: "Executions", count: executions.length },
        ]}
      />

      <TabPanel tabId="overview" activeTab={activeTab}>
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Agent Summary</CardTitle>
              <CardDescription>Runtime configuration and timestamps.</CardDescription>
            </CardHeader>
            <CardContent>
              <dl className="grid grid-cols-2 gap-4 text-xs">
                <div>
                  <dt className="text-muted">Selected LLM</dt>
                  <dd className="mt-1 flex items-center gap-1.5 font-medium">
                    <Cpu className="h-3.5 w-3.5 text-brand-accent" />
                    {agent.llmConfigName || agent.modelName}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">Provider</dt>
                  <dd className="mt-1 font-medium">
                    {agent.provider === "gemini" ? "Google Gemini" : "OpenAI"}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">Created</dt>
                  <dd className="mt-1 text-foreground/90">
                    {new Date(agent.createdAt).toLocaleString()}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">Last Updated</dt>
                  <dd className="mt-1 text-foreground/90">
                    {new Date(agent.updatedAt).toLocaleString()}
                  </dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Equipped Capabilities</CardTitle>
              <CardDescription>Tools, memories, and skills bound to this agent.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-muted">
                  <Wrench className="h-3.5 w-3.5" /> Assigned Tools
                </span>
                <span className="font-medium">
                  {agent.tools.length > 0 ? agent.tools.join(", ") : "None"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-muted">
                  <Brain className="h-3.5 w-3.5" /> Assigned Memories
                </span>
                <span className="font-medium">{assignedMemories.length}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-muted">
                  <BookOpen className="h-3.5 w-3.5" /> Assigned Skills
                </span>
                <span className="font-medium">{assignedSkills.length}</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </TabPanel>

      <TabPanel tabId="configuration" activeTab={activeTab}>
        <div className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>System Instructions</CardTitle>
                <CardDescription>Base instructions supplied on every execution.</CardDescription>
              </div>
              <Button size="sm" variant="outline" onClick={() => setEditOpen(true)}>
                <Pencil className="h-3.5 w-3.5" />
                Edit Configuration
              </Button>
            </CardHeader>
            <CardContent>
              <pre className="whitespace-pre-wrap rounded-lg border border-border bg-background p-4 font-mono text-xs leading-relaxed">
                {agent.systemPrompt}
              </pre>
            </CardContent>
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Assigned Memories ({assignedMemories.length})</CardTitle>
              </CardHeader>
              <CardContent>
                {assignedMemories.length === 0 ? (
                  <p className="text-xs text-muted">No memories assigned.</p>
                ) : (
                  <ul className="space-y-2">
                    {assignedMemories.map((m) => (
                      <li key={m.id} className="rounded-lg border border-border bg-background p-3 text-xs">
                        <Link href={`/memory/${m.id}`} className="font-medium hover:text-brand-accent">
                          {m.title}
                        </Link>
                        <p className="mt-1 line-clamp-2 text-muted">{m.content}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Assigned Skills ({assignedSkills.length})</CardTitle>
              </CardHeader>
              <CardContent>
                {assignedSkills.length === 0 ? (
                  <p className="text-xs text-muted">No skills assigned.</p>
                ) : (
                  <ul className="space-y-2">
                    {assignedSkills.map((s) => (
                      <li key={s.id} className="rounded-lg border border-border bg-background p-3 text-xs">
                        <Link href={`/skills/${s.id}`} className="font-medium hover:text-brand-accent">
                          {s.name}
                        </Link>
                        <p className="mt-1 line-clamp-2 text-muted">{s.description}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </TabPanel>

      <TabPanel tabId="executions" activeTab={activeTab}>
        {executions.length === 0 ? (
          <EmptyState
            icon={Activity}
            title="No executions yet"
            description="Run this agent in the Playground to inspect execution logs."
            action={
              <Link href={`/agents/${agent.id}/playground`}>
                <Button>
                  <Play className="h-3.5 w-3.5" />
                  Open Playground
                </Button>
              </Link>
            }
          />
        ) : (
          <DataTable
            caption="Agent executions"
            headers={["Instruction", "Status", "Duration", "Date", "Action"]}
          >
            {executions.map((exec) => (
              <tr key={exec.id} className="hover:bg-surface-muted/40">
                <td className="max-w-md truncate px-4 py-3 text-xs">
                  {exec.instruction}
                </td>
                <td className="px-4 py-3">
                  <Badge
                    tone={
                      exec.status === "success"
                        ? "emerald"
                        : exec.status === "failed"
                          ? "rose"
                          : "amber"
                    }
                  >
                    {exec.status}
                  </Badge>
                </td>
                <td className="px-4 py-3 text-xs text-muted tabular-nums">
                  {exec.durationMs}ms
                </td>
                <td className="px-4 py-3 text-xs text-muted whitespace-nowrap">
                  {new Date(exec.createdAt).toLocaleString()}
                </td>
                <td className="px-4 py-3">
                  <Link href={`/executions/${exec.id}`}>
                    <Button size="sm" variant="ghost">
                      View Details
                    </Button>
                  </Link>
                </td>
              </tr>
            ))}
          </DataTable>
        )}
      </TabPanel>

      <AgentFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        editingAgent={agent}
        onSaved={(updated) => setAgent(updated)}
      />
    </div>
  );
}
