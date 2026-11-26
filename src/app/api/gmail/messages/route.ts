import { requireApiUser } from "@/lib/auth/session";
import {
  getGmailConnectionStatus,
  listCachedEmails,
} from "@/lib/services/inboxService";
import { apiOk, handleRouteError } from "@/lib/http/responses";

export async function GET() {
  try {
    const user = await requireApiUser();
    const [connection, messages] = await Promise.all([
      getGmailConnectionStatus(user.id),
      listCachedEmails(user.id),
    ]);
    return apiOk({ connection, messages });
  } catch (error) {
    return handleRouteError(error);
  }
}
