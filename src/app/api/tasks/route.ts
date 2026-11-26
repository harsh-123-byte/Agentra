import { z } from "zod";
import { requireApiUser } from "@/lib/auth/session";
import { createUserTask, listUserTasks } from "@/lib/services/taskService";
import { apiOk, handleRouteError } from "@/lib/http/responses";

const CreateTaskSchema = z.object({
  title: z.string().trim().min(1, "Task title is required.").max(200),
  description: z.string().trim().max(2000).optional(),
  status: z.enum(["todo", "in_progress", "done"]).optional(),
  priority: z.enum(["low", "medium", "high"]).optional(),
  dueDate: z.string().optional(),
  agentId: z.string().optional(),
  sourceEmailId: z.string().optional(),
});

export async function GET() {
  try {
    const user = await requireApiUser();
    const tasks = await listUserTasks(user.id);
    return apiOk({ tasks });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const body = await request.json();
    const input = CreateTaskSchema.parse(body);
    const task = await createUserTask(user.id, input);
    return apiOk({ task }, 201);
  } catch (error) {
    return handleRouteError(error);
  }
}
