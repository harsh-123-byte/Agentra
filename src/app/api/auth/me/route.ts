import { requireApiUser } from "@/lib/auth/session";
import { apiOk, handleRouteError } from "@/lib/http/responses";

export async function GET() {
  try {
    const user = await requireApiUser();
    return apiOk({ user });
  } catch (error) {
    return handleRouteError(error);
  }
}
