import { z } from "zod";
import { requireApiUser } from "@/lib/auth/session";
import { syncUserGmailInbox } from "@/lib/services/inboxService";
import { apiOk, handleRouteError } from "@/lib/http/responses";

const SyncSchema = z.object({
  maxResults: z.number().int().min(1).max(30).optional(),
});

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const body = await request.json().catch(() => ({}));
    const input = SyncSchema.parse(body);
    const { messages, jobScanSummary } = await syncUserGmailInbox(
      user.id,
      input.maxResults ?? 15
    );
    return apiOk({ messages, jobScanSummary });
  } catch (error) {
    return handleRouteError(error);
  }
}
