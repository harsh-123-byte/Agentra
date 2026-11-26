import type { LLMProviderId } from "./llm";

export type AgentCapability =
  | "email_triage"
  | "reply_drafting"
  | "task_extraction"
  | "research_synthesis"
  | "general_assistant";

export interface AgentDTO {
  id: string;
  userId: string;
  name: string;
  role: string;
  description: string;
  systemPrompt: string;
  provider: LLMProviderId;
  modelName: string;
  llmConfigId?: string;
  llmConfigName?: string;
  temperature: number;
  capabilities: AgentCapability[];
  tools: string[];
  memoryIds: string[];
  skillIds: string[];
  isActive: boolean;
  runCount: number;
  lastRunAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateAgentInput {
  name: string;
  role?: string;
  description: string;
  systemPrompt: string;
  provider: LLMProviderId;
  modelName: string;
  llmConfigId?: string;
  temperature?: number;
  capabilities?: AgentCapability[];
  tools?: string[];
  memoryIds?: string[];
  skillIds?: string[];
  isActive?: boolean;
}

export type UpdateAgentInput = Partial<CreateAgentInput>;

export interface MemoryDTO {
  id: string;
  userId: string;
  title: string;
  description: string;
  content: string;
  assignedAgents: Array<{ id: string; name: string }>;
  createdAt: string;
  updatedAt: string;
}

export interface CreateMemoryInput {
  title: string;
  description?: string;
  content: string;
}

export type UpdateMemoryInput = Partial<CreateMemoryInput>;

export interface SkillDTO {
  id: string;
  userId: string;
  name: string;
  description: string;
  instructionsMarkdown: string;
  assignedAgents: Array<{ id: string; name: string }>;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSkillInput {
  name: string;
  description: string;
  instructionsMarkdown: string;
}

export type UpdateSkillInput = Partial<CreateSkillInput>;

export type ExecutionStatus = "running" | "success" | "failed";

export interface ExecutionStepDTO {
  step: string;
  detail: string;
  timestamp: string;
}

export interface ExecutionToolCallDTO {
  tool: string;
  input: string;
  outputSummary: string;
  status: "success" | "failed" | "skipped";
}

export interface ExecutionDTO {
  id: string;
  userId: string;
  agentId: string;
  agentName: string;
  conversationId?: string;
  instruction: string;
  finalResponse: string;
  status: ExecutionStatus;
  provider: LLMProviderId;
  modelName: string;
  llmConfigName?: string;
  durationMs: number;
  tokensUsed: number;
  steps: ExecutionStepDTO[];
  toolCalls: ExecutionToolCallDTO[];
  error?: string;
  createdAt: string;
}

export interface ConversationMessageDTO {
  id: string;
  role: "user" | "assistant";
  content: string;
  provider?: LLMProviderId;
  model?: string;
  tokensUsed?: number;
  latencyMs?: number;
  executionId?: string;
  createdAt: string;
}

export interface ConversationDTO {
  id: string;
  userId: string;
  agentId: string;
  agentName?: string;
  title: string;
  provider: LLMProviderId;
  modelName: string;
  messages: ConversationMessageDTO[];
  totalTokens: number;
  createdAt: string;
  updatedAt: string;
}

export type TaskStatus = "todo" | "in_progress" | "done";
export type TaskPriority = "low" | "medium" | "high";

export interface TaskDTO {
  id: string;
  userId: string;
  agentId?: string;
  sourceEmailId?: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTaskInput {
  title: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  dueDate?: string;
  agentId?: string;
  sourceEmailId?: string;
}

export type UpdateTaskInput = Partial<CreateTaskInput>;

export type ToolIntegrationState =
  | "not_connected"
  | "connected"
  | "configuration_required"
  | "failed";

export interface ToolIntegrationDTO {
  id: string;
  name: string;
  description: string;
  state: ToolIntegrationState;
  connectedEmail?: string;
  lastSyncedAt?: string;
  error?: string;
  readOnly: boolean;
  supportedCapabilities: string[];
  unsupportedCapabilities: string[];
}
