import "server-only";
import { GoogleGenAI } from "@google/genai";
import { serverEnv } from "@/lib/config/env";
import { AppError } from "@/lib/http/responses";
import type {
  LLMCompletionRequest,
  LLMCompletionResponse,
  LLMProvider,
} from "@/types/llm";

const GEMINI_FALLBACK_ORDER = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-flash-lite-latest",
];

const PER_ATTEMPT_TIMEOUT_MS = 6_000;
const DEGRADED_COOLDOWN_MS = 5 * 60 * 1000; // 5 minutes

declare global {
  var __agentraGeminiDegraded: Map<string, number> | undefined;
}

function getDegradedMap(): Map<string, number> {
  if (!globalThis.__agentraGeminiDegraded) {
    globalThis.__agentraGeminiDegraded = new Map();
  }
  return globalThis.__agentraGeminiDegraded;
}

function isModelDegraded(model: string): boolean {
  const until = getDegradedMap().get(model);
  if (!until) return false;
  if (Date.now() > until) {
    getDegradedMap().delete(model);
    return false;
  }
  return true;
}

function markModelDegraded(model: string): void {
  getDegradedMap().set(model, Date.now() + DEGRADED_COOLDOWN_MS);
}

function isTransientOrModelError(err: unknown): boolean {
  const raw = err instanceof Error ? `${err.name} ${err.message}` : String(err);
  return /503|429|404|504|UNAVAILABLE|high demand|overloaded|RESOURCE_EXHAUSTED|NOT_FOUND|no longer available|TimeoutError|AbortError|aborted|abort|timed out/i.test(
    raw
  );
}

export class GeminiProvider implements LLMProvider {
  readonly id = "gemini" as const;
  readonly displayName = "Google Gemini";

  isConfigured(): boolean {
    return Boolean(serverEnv.geminiApiKey);
  }

  async generateCompletion(
    request: LLMCompletionRequest
  ): Promise<LLMCompletionResponse> {
    const apiKey = request.apiKey?.trim() || serverEnv.geminiApiKey;
    if (!apiKey) {
      throw new AppError(
        "GEMINI_NOT_CONFIGURED",
        "No Google Gemini API key is configured. Add one in LLMs or set GEMINI_API_KEY in .env.local.",
        400
      );
    }

    const startedAt = Date.now();
    const ai = new GoogleGenAI({ apiKey });

    const contents = request.messages
      .filter((msg) => msg.role !== "system")
      .map((msg) => ({
        role: msg.role === "assistant" ? "model" : "user",
        parts: [{ text: msg.content }],
      }));

    const systemParts = [
      request.systemPrompt,
      ...request.messages
        .filter((msg) => msg.role === "system")
        .map((msg) => msg.content),
    ]
      .filter((part): part is string => Boolean(part && part.trim().length > 0))
      .join("\n\n");

    const requested = request.model?.trim() || "gemini-3.5-flash-lite";
    const allCandidates = [
      requested,
      ...GEMINI_FALLBACK_ORDER.filter((m) => m !== requested),
    ];
    const healthyFirst = allCandidates.filter((m) => !isModelDegraded(m));
    const candidates = (
      healthyFirst.length > 0 ? healthyFirst : allCandidates
    ).slice(0, 3);

    let lastError: unknown;

    for (let i = 0; i < candidates.length; i++) {
      const candidateModel = candidates[i];
      try {
        const response = await ai.models.generateContent({
          model: candidateModel,
          contents,
          config: {
            abortSignal: AbortSignal.timeout(PER_ATTEMPT_TIMEOUT_MS),
            ...(systemParts ? { systemInstruction: systemParts } : {}),
            ...(request.temperature !== undefined
              ? { temperature: request.temperature }
              : {}),
            ...(request.maxTokens !== undefined
              ? { maxOutputTokens: request.maxTokens }
              : {}),
            ...(request.responseFormat === "json"
              ? { responseMimeType: "application/json" }
              : {}),
          },
        });

        const content = response.text?.trim() ?? "";
        const latencyMs = Date.now() - startedAt;

        return {
          provider: this.id,
          model: candidateModel,
          content,
          latencyMs,
          usage: {
            promptTokens: response.usageMetadata?.promptTokenCount,
            completionTokens: response.usageMetadata?.candidatesTokenCount,
            totalTokens: response.usageMetadata?.totalTokenCount,
          },
        };
      } catch (err) {
        lastError = err;
        const hasMore = i < candidates.length - 1;
        if (hasMore && isTransientOrModelError(err)) {
          markModelDegraded(candidateModel);
          continue;
        }
        throw err;
      }
    }

    throw lastError instanceof Error
      ? lastError
      : new Error("Gemini completion failed across fallback models.");
  }
}
