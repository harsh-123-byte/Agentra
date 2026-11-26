import { requireApiUser } from "@/lib/auth/session";
import { disconnectGmail } from "@/lib/services/inboxService";
import { apiOk, handleRouteError } from "@/lib/http/responses";

export async function POST() {
  try {
    const user = await requireApiUser();
    await disconnectGmail(user.id);
    return apiOk({ disconnected: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
