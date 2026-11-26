export type LLMProviderId = "gemini" | "openai";

export type LLMConnectionStatus = "connected" | "failed" | "untested";

export interface LLMModelInfo {
  id: string;
  label: string;
  provider: LLMProviderId;
  description: string;
  contextWindow: number;
  supportsJson: boolean;
}

export interface LLMConfigDTO {
  id: string;
  userId: string;
  name: string;
  provider: LLMProviderId;
  modelName: string;
  maskedKeyPreview: string;
  description: string;
  status: LLMConnectionStatus;
  lastTestedAt?: string;
  lastError?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateLLMConfigInput {
  name: string;
  provider: LLMProviderId;
  modelName: string;
  apiKey: string;
  description?: string;
}

export interface UpdateLLMConfigInput {
  name?: string;
  provider?: LLMProviderId;
  modelName?: string;
  apiKey?: string;
  description?: string;
}

export interface LLMTestResult {
  connected: boolean;
  provider: LLMProviderId;
  modelName: string;
  message: string;
  latencyMs?: number;
}

export interface LLMMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface LLMCompletionRequest {
  provider: LLMProviderId;
  model: string;
  apiKey?: string;
  systemPrompt?: string;
  messages: LLMMessage[];
  temperature?: number;
  maxTokens?: number;
  responseFormat?: "text" | "json";
}

export interface LLMUsage {
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
}

export interface LLMCompletionResponse {
  provider: LLMProviderId;
  model: string;
  content: string;
  usage?: LLMUsage;
  latencyMs: number;
}

export interface LLMProvider {
  readonly id: LLMProviderId;
  readonly displayName: string;
  isConfigured(): boolean;
  generateCompletion(request: LLMCompletionRequest): Promise<LLMCompletionResponse>;
}
