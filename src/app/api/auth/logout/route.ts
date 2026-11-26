import { clearSessionCookie } from "@/lib/auth/session";
import { apiOk } from "@/lib/http/responses";

export async function POST() {
  await clearSessionCookie();
  return apiOk({ signedOut: true });
}
