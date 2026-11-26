import { z } from "zod";
import { requireApiUser } from "@/lib/auth/session";
import {
  deleteUserMemory,
  getUserMemoryById,
  setMemoryAgentAssignments,
  updateUserMemory,
} from "@/lib/services/memoryService";
import { apiOk, handleRouteError } from "@/lib/http/responses";

const UpdateMemorySchema = z.object({
  title: z.string().trim().min(2).max(140).optional(),
  description: z.string().trim().max(400).optional(),
  content: z.string().trim().min(4).max(20000).optional(),
  assignedAgentIds: z.array(z.string().trim()).optional(),
});

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireApiUser();
    const { id } = await params;
    const memory = await getUserMemoryById(user.id, id);
    return apiOk({ memory });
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
    const input = UpdateMemorySchema.parse(body);

    let memory = await getUserMemoryById(user.id, id);
    if (
      input.title !== undefined ||
      input.description !== undefined ||
      input.content !== undefined
    ) {
      memory = await updateUserMemory(user.id, id, {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.description !== undefined
          ? { description: input.description }
          : {}),
        ...(input.content !== undefined ? { content: input.content } : {}),
      });
    }
    if (input.assignedAgentIds !== undefined) {
      memory = await setMemoryAgentAssignments(user.id, id, input.assignedAgentIds);
    }

    return apiOk({ memory });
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
    await deleteUserMemory(user.id, id);
    return apiOk({ deleted: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
