import type { LLMModelInfo, LLMProviderId } from "@/types/llm";

export const LLM_MODELS: LLMModelInfo[] = [
  {
    id: "gemini-3.5-flash-lite",
    label: "Gemini 3.5 Flash Lite (Fastest)",
    provider: "gemini",
    description: "Sub-second low-latency model ideal for agents, Gmail triage, and job scanning.",
    contextWindow: 1000000,
    supportsJson: true,
  },
  {
    id: "gemini-3.1-flash-lite",
    label: "Gemini 3.1 Flash Lite",
    provider: "gemini",
    description: "High-throughput Flash Lite model with automatic availability fallback.",
    contextWindow: 1000000,
    supportsJson: true,
  },
  {
    id: "gemini-flash-lite-latest",
    label: "Gemini Flash Lite Latest",
    provider: "gemini",
    description: "Always points to Google's latest fast Flash Lite endpoint.",
    contextWindow: 1000000,
    supportsJson: true,
  },
  {
    id: "gemini-3.8-flash",
    label: "Gemini 3.8 Flash",
    provider: "gemini",
    description: "Standard Gemini 3.8 Flash (auto-falls back to Flash Lite during demand spikes).",
    contextWindow: 1000000,
    supportsJson: true,
  },
  {
    id: "gemini-4-hydrogen",
    label: "Gemini 4 Hydrogen",
    provider: "gemini",
    description: "Higher-reasoning Gemini 4 model for complex multi-step instructions.",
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
  return provider === "gemini" ? "gemini-3.5-flash-lite" : "gpt-4o-mini";
}
