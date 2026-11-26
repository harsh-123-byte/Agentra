import { z } from "zod";
import { requireApiUser } from "@/lib/auth/session";
import { createUserMemory, listUserMemories } from "@/lib/services/memoryService";
import { apiOk, handleRouteError } from "@/lib/http/responses";

const CreateMemorySchema = z.object({
  title: z.string().trim().min(2, "Memory title is required.").max(140),
  description: z.string().trim().max(400).optional(),
  content: z.string().trim().min(4, "Memory content is required.").max(20000),
});

export async function GET() {
  try {
    const user = await requireApiUser();
    const memories = await listUserMemories(user.id);
    return apiOk({ memories });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const body = await request.json();
    const input = CreateMemorySchema.parse(body);
    const memory = await createUserMemory(user.id, input);
    return apiOk({ memory }, 201);
  } catch (error) {
    return handleRouteError(error);
  }
}
