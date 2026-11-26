import "server-only";
import { getIntegrationReadiness } from "@/lib/config/env";
import { isDatabaseConnected } from "@/lib/db/mongoose";
import { listUserAgents } from "./agentService";
import { listUserLLMs } from "./llmConfigService";
import { listUserExecutions } from "./executionService";
import { getGmailConnectionStatus } from "./inboxService";
import type { DashboardSummaryDTO } from "@/types/api";

export async function getUserDashboardSummary(
  userId: string
): Promise<DashboardSummaryDTO> {
  const readiness = getIntegrationReadiness();

  const [agents, llms, executions, gmail] = await Promise.all([
    listUserAgents(userId),
    listUserLLMs(userId),
    listUserExecutions(userId),
    getGmailConnectionStatus(userId),
  ]);

  return {
    stats: {
      totalAgents: agents.length,
      activeAgents: agents.filter((a) => a.isActive).length,
      configuredLlms: llms.length,
      connectedTools: gmail.connected ? 1 : 0,
      totalExecutions: executions.length,
      successfulExecutions: executions.filter((e) => e.status === "success").length,
      failedExecutions: executions.filter((e) => e.status === "failed").length,
    },
    recentAgents: agents.slice(0, 5),
    recentExecutions: executions.slice(0, 5),
    readiness: {
      ...readiness,
      mongodbConnected: readiness.mongodbConfigured && isDatabaseConnected(),
    },
    gmail: {
      connected: gmail.connected,
      googleEmail: gmail.googleEmail,
      lastSyncedAt: gmail.lastSyncedAt,
    },
  };
}
