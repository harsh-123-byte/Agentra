import { z } from "zod";
import { requireApiUser } from "@/lib/auth/session";
import { dispatchGmailDraftOrSend } from "@/lib/services/inboxService";
import { apiOk, handleRouteError } from "@/lib/http/responses";

const DraftSchema = z.object({
  to: z.string().trim().email("Enter a valid recipient email address."),
  subject: z.string().trim().min(1, "Subject is required.").max(300),
  body: z.string().trim().min(1, "Message body is required.").max(20000),
  threadId: z.string().trim().optional(),
  sendImmediately: z.boolean().optional(),
});

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const body = await request.json();
    const input = DraftSchema.parse(body);
    const result = await dispatchGmailDraftOrSend(user.id, input);
    return apiOk(result);
  } catch (error) {
    return handleRouteError(error);
  }
}
