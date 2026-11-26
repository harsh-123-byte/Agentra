import type { NextRequest } from "next/server";
import { requireApiUser } from "@/lib/auth/session";
import { listAgentConversations } from "@/lib/services/agentService";
import { apiOk, handleRouteError } from "@/lib/http/responses";

export async function GET(request: NextRequest) {
  try {
    const user = await requireApiUser();
    const agentId = request.nextUrl.searchParams.get("agentId") ?? undefined;
    const conversations = await listAgentConversations(user.id, agentId);
    return apiOk({ conversations });
  } catch (error) {
    return handleRouteError(error);
  }
}
