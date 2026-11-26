import { z } from "zod";
import { requireApiUser } from "@/lib/auth/session";
import { createUserSkill, listUserSkills } from "@/lib/services/skillService";
import { apiOk, handleRouteError } from "@/lib/http/responses";

const CreateSkillSchema = z.object({
  name: z.string().trim().min(2, "Skill name is required.").max(120),
  description: z.string().trim().min(4, "Description is required.").max(400),
  instructionsMarkdown: z
    .string()
    .trim()
    .min(4, "Markdown instructions are required.")
    .max(20000),
});

export async function GET() {
  try {
    const user = await requireApiUser();
    const skills = await listUserSkills(user.id);
    return apiOk({ skills });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const body = await request.json();
    const input = CreateSkillSchema.parse(body);
    const skill = await createUserSkill(user.id, input);
    return apiOk({ skill }, 201);
  } catch (error) {
    return handleRouteError(error);
  }
}
