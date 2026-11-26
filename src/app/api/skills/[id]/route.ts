import { z } from "zod";
import { requireApiUser } from "@/lib/auth/session";
import {
  deleteUserSkill,
  getUserSkillById,
  setSkillAgentAssignments,
  updateUserSkill,
} from "@/lib/services/skillService";
import { apiOk, handleRouteError } from "@/lib/http/responses";

const UpdateSkillSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().min(4).max(400).optional(),
  instructionsMarkdown: z.string().trim().min(4).max(20000).optional(),
  assignedAgentIds: z.array(z.string().trim()).optional(),
});

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireApiUser();
    const { id } = await params;
    const skill = await getUserSkillById(user.id, id);
    return apiOk({ skill });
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
    const input = UpdateSkillSchema.parse(body);

    let skill = await getUserSkillById(user.id, id);
    if (
      input.name !== undefined ||
      input.description !== undefined ||
      input.instructionsMarkdown !== undefined
    ) {
      skill = await updateUserSkill(user.id, id, {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined
          ? { description: input.description }
          : {}),
        ...(input.instructionsMarkdown !== undefined
          ? { instructionsMarkdown: input.instructionsMarkdown }
          : {}),
      });
    }
    if (input.assignedAgentIds !== undefined) {
      skill = await setSkillAgentAssignments(user.id, id, input.assignedAgentIds);
    }

    return apiOk({ skill });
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
    await deleteUserSkill(user.id, id);
    return apiOk({ deleted: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
