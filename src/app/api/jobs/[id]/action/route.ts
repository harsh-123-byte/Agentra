import { z } from "zod";
import { requireApiUser } from "@/lib/auth/session";
import { actOnJobApplication } from "@/lib/services/jobAgentService";
import { apiOk, handleRouteError } from "@/lib/http/responses";

const ActionSchema = z.object({
  action: z.enum(["send", "draft", "mark_applied", "skip"]),
  recipientEmail: z.string().trim().max(180).optional(),
  tailoredSubject: z.string().trim().max(300).optional(),
  tailoredCoverLetter: z.string().trim().max(20000).optional(),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireApiUser();
    const { id } = await params;
    const body = await request.json();
    const input = ActionSchema.parse(body);

    const application = await actOnJobApplication(user.id, id, input);
    return apiOk({ application });
  } catch (error) {
    return handleRouteError(error);
  }
}
