import "server-only";
import { z } from "zod";
import { getLLMProvider } from "./registry";
import type {
  LLMCompletionRequest,
  LLMCompletionResponse,
  LLMProviderId,
  LLMTestResult,
} from "@/types/llm";
import type { EmailAnalysisResult } from "@/types/gmail";

const EmailAnalysisSchema = z.object({
  summary: z.string().min(1),
  category: z.enum(["urgent", "action_required", "fyi", "newsletter", "other"]),
  priority: z.enum(["low", "medium", "high"]),
  suggestedReply: z.string().default(""),
  extractedTasks: z
    .array(
      z.object({
        title: z.string().min(1),
        description: z.string().default(""),
        priority: z.enum(["low", "medium", "high"]).default("medium"),
      })
    )
    .default([]),
});

function parseJsonFromModelOutput(raw: string): unknown {
  const cleaned = raw
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  return JSON.parse(cleaned);
}

export class LLMService {
  static async complete(request: LLMCompletionRequest): Promise<LLMCompletionResponse> {
    const provider = getLLMProvider(request.provider);
    return provider.generateCompletion(request);
  }

  static async testConnection(params: {
    provider: LLMProviderId;
    modelName: string;
    apiKey?: string;
  }): Promise<LLMTestResult> {
    const provider = getLLMProvider(params.provider);
    const startedAt = Date.now();
    try {
      const response = await provider.generateCompletion({
        provider: params.provider,
        model: params.modelName,
        apiKey: params.apiKey,
        messages: [{ role: "user", content: "Reply with OK." }],
        maxTokens: 16,
        temperature: 0,
      });

      return {
        connected: true,
        provider: params.provider,
        modelName: response.model,
        message: `Connected successfully to ${provider.displayName} (${response.model}).`,
        latencyMs: response.latencyMs,
      };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Connection test failed.";
      return {
        connected: false,
        provider: params.provider,
        modelName: params.modelName,
        message,
        latencyMs: Date.now() - startedAt,
      };
    }
  }

  static async analyzeEmail(params: {
    provider: LLMProviderId;
    model: string;
    apiKey?: string;
    systemPrompt?: string;
    from: string;
    subject: string;
    bodyText: string;
  }): Promise<{ analysis: EmailAnalysisResult; completion: LLMCompletionResponse }> {
    const prompt = [
      "Analyze the following email and return ONLY valid JSON matching this schema:",
      "{",
      '  "summary": "2-3 sentence concise summary",',
      '  "category": "urgent" | "action_required" | "fyi" | "newsletter" | "other",',
      '  "priority": "low" | "medium" | "high",',
      '  "suggestedReply": "Polite, ready-to-send reply draft (or empty string if no reply needed)",',
      '  "extractedTasks": [{ "title": "Short action item", "description": "Details", "priority": "low" | "medium" | "high" }]',
      "}",
      "",
      `From: ${params.from}`,
      `Subject: ${params.subject}`,
      "Body:",
      params.bodyText.slice(0, 8000),
    ].join("\n");

    const completion = await this.complete({
      provider: params.provider,
      model: params.model,
      apiKey: params.apiKey,
      systemPrompt:
        params.systemPrompt ??
        "You are Agentra's executive inbox triage agent. Extract accurate summaries, replies, and actionable tasks.",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.2,
      responseFormat: "json",
    });

    const parsed = EmailAnalysisSchema.parse(parseJsonFromModelOutput(completion.content));
    return {
      analysis: parsed,
      completion,
    };
  }
}
