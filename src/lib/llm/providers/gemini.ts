import "server-only";
import { GoogleGenAI } from "@google/genai";
import { serverEnv } from "@/lib/config/env";
import { AppError } from "@/lib/http/responses";
import type {
  LLMCompletionRequest,
  LLMCompletionResponse,
  LLMProvider,
} from "@/types/llm";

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

    const response = await ai.models.generateContent({
      model: request.model || "gemini-3.8-flash",
      contents,
      config: {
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
      model: request.model || "gemini-3.8-flash",
      content,
      latencyMs,
      usage: {
        promptTokens: response.usageMetadata?.promptTokenCount,
        completionTokens: response.usageMetadata?.candidatesTokenCount,
        totalTokens: response.usageMetadata?.totalTokenCount,
      },
    };
  }
}
