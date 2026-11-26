import "server-only";
import OpenAI from "openai";
import { serverEnv } from "@/lib/config/env";
import { AppError } from "@/lib/http/responses";
import type {
  LLMCompletionRequest,
  LLMCompletionResponse,
  LLMProvider,
} from "@/types/llm";

export class OpenAIProvider implements LLMProvider {
  readonly id = "openai" as const;
  readonly displayName = "OpenAI";

  isConfigured(): boolean {
    return Boolean(serverEnv.openaiApiKey);
  }

  async generateCompletion(
    request: LLMCompletionRequest
  ): Promise<LLMCompletionResponse> {
    const apiKey = request.apiKey?.trim() || serverEnv.openaiApiKey;
    if (!apiKey) {
      throw new AppError(
        "OPENAI_NOT_CONFIGURED",
        "No OpenAI API key is configured. Add one in LLMs or set OPENAI_API_KEY in .env.local.",
        400
      );
    }

    const startedAt = Date.now();
    const client = new OpenAI({ apiKey });

    const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [];
    if (request.systemPrompt?.trim()) {
      messages.push({ role: "system", content: request.systemPrompt.trim() });
    }
    for (const msg of request.messages) {
      messages.push({
        role: msg.role,
        content: msg.content,
      });
    }

    const model = request.model || "gpt-4o-mini";
    const completion = await client.chat.completions.create({
      model,
      messages,
      ...(request.temperature !== undefined
        ? { temperature: request.temperature }
        : {}),
      ...(request.maxTokens !== undefined
        ? { max_tokens: request.maxTokens }
        : {}),
      ...(request.responseFormat === "json"
        ? { response_format: { type: "json_object" } }
        : {}),
    });

    const content = completion.choices[0]?.message?.content?.trim() ?? "";
    const latencyMs = Date.now() - startedAt;

    return {
      provider: this.id,
      model,
      content,
      latencyMs,
      usage: {
        promptTokens: completion.usage?.prompt_tokens,
        completionTokens: completion.usage?.completion_tokens,
        totalTokens: completion.usage?.total_tokens,
      },
    };
  }
}
