import { z } from "zod";
import { requireApiUser } from "@/lib/auth/session";
import { serverEnv } from "@/lib/config/env";
import {
  getGmailConnectionStatus,
  syncUserGmailInbox,
} from "@/lib/services/inboxService";
import {
  listJobApplications,
  processUserEmailsForJobOpenings,
} from "@/lib/services/jobAgentService";
import { apiOk, handleRouteError } from "@/lib/http/responses";

const ScanSchema = z.object({
  syncFirst: z.boolean().optional(),
  onlyUnscanned: z.boolean().optional(),
  maxEmails: z.number().int().min(1).max(20).optional(),
});

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const body = await request.json().catch(() => ({}));
    const input = ScanSchema.parse(body);

    const gmail = await getGmailConnectionStatus(user.id);
    if (input.syncFirst !== false && gmail.connected && serverEnv.mongodbUri) {
      await syncUserGmailInbox(user.id, 15, { skipJobScan: true });
    }

    const summary = await processUserEmailsForJobOpenings(user.id, {
      onlyUnscanned: input.onlyUnscanned ?? true,
      maxEmails: input.maxEmails ?? 10,
    });
    const applications = await listJobApplications(user.id);

    return apiOk({ summary, applications });
  } catch (error) {
    return handleRouteError(error);
  }
}
