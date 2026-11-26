import type { AgentDTO, ExecutionDTO } from "./agent";

export interface ApiSuccess<T> {
  ok: true;
  data: T;
}

export interface ApiError {
  ok: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export type ApiResponse<T> = ApiSuccess<T> | ApiError;

export interface SystemReadinessDTO {
  mongodbConfigured: boolean;
  mongodbConnected: boolean;
  geminiConfigured: boolean;
  openaiConfigured: boolean;
  googleOAuthConfigured: boolean;
}

export interface DashboardSummaryDTO {
  stats: {
    totalAgents: number;
    activeAgents: number;
    configuredLlms: number;
    connectedTools: number;
    totalExecutions: number;
    successfulExecutions: number;
    failedExecutions: number;
  };
  recentAgents: AgentDTO[];
  recentExecutions: ExecutionDTO[];
  readiness: SystemReadinessDTO;
  gmail: {
    connected: boolean;
    googleEmail?: string;
    lastSyncedAt?: string;
  };
}
