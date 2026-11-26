import { requireApiUser } from "@/lib/auth/session";
import { getUserExecutionById } from "@/lib/services/executionService";
import { apiOk, handleRouteError } from "@/lib/http/responses";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireApiUser();
    const { id } = await params;
    const execution = await getUserExecutionById(user.id, id);
    return apiOk({ execution });
  } catch (error) {
    return handleRouteError(error);
  }
}
