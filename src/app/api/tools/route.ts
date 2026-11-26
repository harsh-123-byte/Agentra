import { requireApiUser } from "@/lib/auth/session";
import { listUserToolIntegrations } from "@/lib/services/toolService";
import { apiOk, handleRouteError } from "@/lib/http/responses";

export async function GET() {
  try {
    const user = await requireApiUser();
    const tools = await listUserToolIntegrations(user.id);
    return apiOk({ tools });
  } catch (error) {
    return handleRouteError(error);
  }
}
