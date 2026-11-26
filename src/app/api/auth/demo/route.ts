import { serverEnv } from "@/lib/config/env";
import { setSessionCookie } from "@/lib/auth/session";
import { ensureDemoUser } from "@/lib/demo/store";
import { apiError, apiOk } from "@/lib/http/responses";

export async function POST() {
  if (serverEnv.mongodbUri) {
    return apiError(
      "DEMO_DISABLED",
      "Demo login is only active when MONGODB_URI is not configured.",
      403
    );
  }

  const user = ensureDemoUser();
  await setSessionCookie({
    id: user.id,
    email: user.email,
    name: user.name,
  });

  return apiOk({ user });
}
