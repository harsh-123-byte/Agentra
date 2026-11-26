import type { LLMModelInfo, LLMProviderId } from "@/types/llm";

export const LLM_MODELS: LLMModelInfo[] = [
  {
    id: "gemini-3.8-flash",
    label: "Gemini 3.8 Flash",
    provider: "gemini",
    description: "Fast, cost-efficient reasoning and email triage.",
    contextWindow: 1000000,
    supportsJson: true,
  },
  {
    id: "gemini-3.7-flash",
    label: "Gemini 3.7 Flash",
    provider: "gemini",
    description: "Balanced low-latency Gemini model for everyday agent tasks.",
    contextWindow: 1000000,
    supportsJson: true,
  },
  {
    id: "gemini-4-hydrogen",
    label: "Gemini 4 Hydrogen",
    provider: "gemini",
    description: "Flagship Gemini 4 reasoning for complex multi-step workflows.",
    contextWindow: 1000000,
    supportsJson: true,
  },
  {
    id: "gpt-4o-mini",
    label: "GPT-4o mini",
    provider: "openai",
    description: "Low-latency OpenAI model for structured extraction and chat.",
    contextWindow: 128000,
    supportsJson: true,
  },
  {
    id: "gpt-4o",
    label: "GPT-4o",
    provider: "openai",
    description: "Flagship OpenAI omni model for complex agent workflows.",
    contextWindow: 128000,
    supportsJson: true,
  },
];

export function getModelsForProvider(provider: LLMProviderId): LLMModelInfo[] {
  return LLM_MODELS.filter((model) => model.provider === provider);
}

export function getDefaultModelForProvider(provider: LLMProviderId): string {
  return provider === "gemini" ? "gemini-3.8-flash" : "gpt-4o-mini";
}
