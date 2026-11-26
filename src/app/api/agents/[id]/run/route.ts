import { z } from "zod";
import { requireApiUser } from "@/lib/auth/session";
import { runUserAgent } from "@/lib/services/agentService";
import { apiOk, handleRouteError } from "@/lib/http/responses";

const RunAgentSchema = z.object({
  prompt: z.string().trim().min(1, "Prompt is required.").max(12000),
  conversationId: z.string().trim().optional(),
  overrideProvider: z.enum(["gemini", "openai"]).optional(),
  overrideModel: z.string().trim().optional(),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireApiUser();
    const { id } = await params;
    const body = await request.json();
    const input = RunAgentSchema.parse(body);

    const result = await runUserAgent({
      userId: user.id,
      agentId: id,
      prompt: input.prompt,
      conversationId: input.conversationId,
      overrideProvider: input.overrideProvider,
      overrideModel: input.overrideModel,
    });

    return apiOk(result);
  } catch (error) {
    return handleRouteError(error);
  }
}
