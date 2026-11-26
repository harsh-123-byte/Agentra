import { z } from "zod";
import { requireApiUser } from "@/lib/auth/session";
import {
  deleteUserAgent,
  getUserAgentById,
  updateUserAgent,
} from "@/lib/services/agentService";
import { apiOk, handleRouteError } from "@/lib/http/responses";

const UpdateAgentSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  role: z.string().trim().max(120).optional(),
  description: z.string().trim().min(4).max(500).optional(),
  systemPrompt: z.string().trim().min(4).max(8000).optional(),
  provider: z.enum(["gemini", "openai"]).optional(),
  modelName: z.string().trim().min(2).max(80).optional(),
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

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireApiUser();
    const { id } = await params;
    const agent = await getUserAgentById(user.id, id);
    return apiOk({ agent });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireApiUser();
    const { id } = await params;
    const body = await request.json();
    const input = UpdateAgentSchema.parse(body);
    const agent = await updateUserAgent(user.id, id, input);
    return apiOk({ agent });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireApiUser();
    const { id } = await params;
    await deleteUserAgent(user.id, id);
    return apiOk({ deleted: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
