import "server-only";
import type { LLMProvider, LLMProviderId } from "@/types/llm";
import { GeminiProvider } from "./providers/gemini";
import { OpenAIProvider } from "./providers/openai";
import { AppError } from "@/lib/http/responses";

const providers: Record<LLMProviderId, LLMProvider> = {
  gemini: new GeminiProvider(),
  openai: new OpenAIProvider(),
};

export function getLLMProvider(providerId: LLMProviderId): LLMProvider {
  const provider = providers[providerId];
  if (!provider) {
    throw new AppError("UNSUPPORTED_PROVIDER", `Unknown LLM provider: ${providerId}`, 400);
  }
  return provider;
}

export function getProviderStatuses(): Array<{
  id: LLMProviderId;
  displayName: string;
  configured: boolean;
}> {
  return Object.values(providers).map((provider) => ({
    id: provider.id,
    displayName: provider.displayName,
    configured: provider.isConfigured(),
  }));
}
