import { z } from "zod";
import { requireApiUser } from "@/lib/auth/session";
import { LLMService } from "@/lib/llm/service";
import { apiOk, handleRouteError } from "@/lib/http/responses";

const TestCandidateSchema = z.object({
  provider: z.enum(["gemini", "openai"]),
  modelName: z.string().trim().min(2).max(80),
  apiKey: z.string().trim().min(4, "Enter an API key to test."),
});

export async function POST(request: Request) {
  try {
    await requireApiUser();
    const body = await request.json();
    const input = TestCandidateSchema.parse(body);
    const result = await LLMService.testConnection(input);
    return apiOk({ result });
  } catch (error) {
    return handleRouteError(error);
  }
}
