import type { NextRequest } from "next/server";
import { requireApiUser } from "@/lib/auth/session";
import { listUserExecutions } from "@/lib/services/executionService";
import { apiOk, handleRouteError } from "@/lib/http/responses";

export async function GET(request: NextRequest) {
  try {
    const user = await requireApiUser();
    const agentId = request.nextUrl.searchParams.get("agentId") ?? undefined;
    const status = request.nextUrl.searchParams.get("status") ?? undefined;
    const executions = await listUserExecutions(user.id, { agentId, status });
    return apiOk({ executions });
  } catch (error) {
    return handleRouteError(error);
  }
}
