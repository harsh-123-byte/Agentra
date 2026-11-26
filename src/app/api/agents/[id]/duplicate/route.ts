import { requireApiUser } from "@/lib/auth/session";
import { duplicateUserAgent } from "@/lib/services/agentService";
import { apiOk, handleRouteError } from "@/lib/http/responses";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireApiUser();
    const { id } = await params;
    const agent = await duplicateUserAgent(user.id, id);
    return apiOk({ agent }, 201);
  } catch (error) {
    return handleRouteError(error);
  }
}
