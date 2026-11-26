import { z } from "zod";
import { requireApiUser } from "@/lib/auth/session";
import { createUserAgent, listUserAgents } from "@/lib/services/agentService";
import { apiOk, handleRouteError } from "@/lib/http/responses";

const CreateAgentSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(80),
  role: z.string().trim().max(120).optional(),
  description: z
    .string()
    .trim()
    .min(4, "Description must be at least 4 characters.")
    .max(500),
  systemPrompt: z
    .string()
    .trim()
    .min(4, "System instructions must be at least 4 characters.")
    .max(8000),
  provider: z.enum(["gemini", "openai"]),
  modelName: z.string().trim().min(2).max(80),
  llmConfigId: z.string().trim().optional(),
  temperature: z.number().min(0).max(2).optional(),
  capabilities: z
    .array(
      z.enum([
        "email_triage",
        "reply_drafting",
        "task_extraction",
        "research_synthesis",
        "general_assistant",
      ])
    )
    .optional(),
  tools: z.array(z.string().trim()).optional(),
  memoryIds: z.array(z.string().trim()).optional(),
  skillIds: z.array(z.string().trim()).optional(),
  isActive: z.boolean().optional(),
});

export async function GET() {
  try {
    const user = await requireApiUser();
    const agents = await listUserAgents(user.id);
    return apiOk({ agents });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const body = await request.json();
    const input = CreateAgentSchema.parse(body);
    const agent = await createUserAgent(user.id, input);
    return apiOk({ agent }, 201);
  } catch (error) {
    return handleRouteError(error);
  }
}
