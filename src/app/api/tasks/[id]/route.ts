import { z } from "zod";
import { requireApiUser } from "@/lib/auth/session";
import { deleteUserTask, updateUserTask } from "@/lib/services/taskService";
import { apiOk, handleRouteError } from "@/lib/http/responses";

const UpdateTaskSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().trim().max(2000).optional(),
  status: z.enum(["todo", "in_progress", "done"]).optional(),
  priority: z.enum(["low", "medium", "high"]).optional(),
  dueDate: z.string().optional(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireApiUser();
    const { id } = await params;
    const body = await request.json();
    const input = UpdateTaskSchema.parse(body);
    const task = await updateUserTask(user.id, id, input);
    return apiOk({ task });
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
    await deleteUserTask(user.id, id);
    return apiOk({ deleted: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
