import { requireApiUser } from "@/lib/auth/session";
import { testSavedUserLLM } from "@/lib/services/llmConfigService";
import { apiOk, handleRouteError } from "@/lib/http/responses";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireApiUser();
    const { id } = await params;
    const data = await testSavedUserLLM(user.id, id);
    return apiOk(data);
  } catch (error) {
    return handleRouteError(error);
  }
}
