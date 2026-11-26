import { z } from "zod";
import { requireApiUser } from "@/lib/auth/session";
import { analyzeCachedEmail } from "@/lib/services/inboxService";
import { apiOk, handleRouteError } from "@/lib/http/responses";

const AnalyzeSchema = z.object({
  emailId: z.string().trim().min(1),
  agentId: z.string().trim().optional(),
  provider: z.enum(["gemini", "openai"]).optional(),
  model: z.string().trim().optional(),
  createTasks: z.boolean().optional(),
});

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const body = await request.json();
    const input = AnalyzeSchema.parse(body);
    const result = await analyzeCachedEmail({
      userId: user.id,
      emailId: input.emailId,
      agentId: input.agentId,
      provider: input.provider,
      model: input.model,
      createTasks: input.createTasks,
    });
    return apiOk(result);
  } catch (error) {
    return handleRouteError(error);
  }
}
