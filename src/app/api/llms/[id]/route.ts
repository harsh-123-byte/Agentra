import { z } from "zod";
import { requireApiUser } from "@/lib/auth/session";
import { deleteUserLLM, updateUserLLM } from "@/lib/services/llmConfigService";
import { apiOk, handleRouteError } from "@/lib/http/responses";

const UpdateLLMSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  provider: z.enum(["gemini", "openai"]).optional(),
  modelName: z.string().trim().min(2).max(80).optional(),
  apiKey: z.string().trim().min(8).max(500).optional(),
  description: z.string().trim().max(400).optional(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireApiUser();
    const { id } = await params;
    const body = await request.json();
    const input = UpdateLLMSchema.parse(body);
    const llm = await updateUserLLM(user.id, id, input);
    return apiOk({ llm });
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
    await deleteUserLLM(user.id, id);
    return apiOk({ deleted: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
