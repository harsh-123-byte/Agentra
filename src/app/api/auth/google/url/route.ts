import type { NextRequest } from "next/server";
import { getSessionUser, requireApiUser } from "@/lib/auth/session";
import { buildGoogleAuthUrl } from "@/lib/google/oauth";
import { apiOk, handleRouteError } from "@/lib/http/responses";

export async function GET(request: NextRequest) {
  try {
    const modeParam = request.nextUrl.searchParams.get("mode");
    const mode = modeParam === "connect_gmail" ? "connect_gmail" : "login";

    let userId: string | undefined;
    if (mode === "connect_gmail") {
      const user = await requireApiUser();
      userId = user.id;
    } else {
      const existing = await getSessionUser();
      userId = existing?.id;
    }

    const url = await buildGoogleAuthUrl({ mode, userId });
    return apiOk({ url });
  } catch (error) {
    return handleRouteError(error);
  }
}
