import { z } from "zod";
import { requireApiUser } from "@/lib/auth/session";
import { createUserLLM, listUserLLMs } from "@/lib/services/llmConfigService";
import { apiOk, handleRouteError } from "@/lib/http/responses";

const CreateLLMSchema = z.object({
  name: z.string().trim().min(2, "Configuration name is required.").max(100),
  provider: z.enum(["gemini", "openai"]),
  modelName: z.string().trim().min(2, "Model selection is required.").max(80),
  apiKey: z.string().trim().min(8, "API key appears too short.").max(500),
  description: z.string().trim().max(400).optional(),
});

export async function GET() {
  try {
    const user = await requireApiUser();
    const llms = await listUserLLMs(user.id);
    return apiOk({ llms });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const body = await request.json();
    const input = CreateLLMSchema.parse(body);
    const llm = await createUserLLM(user.id, input);
    return apiOk({ llm }, 201);
  } catch (error) {
    return handleRouteError(error);
  }
}
