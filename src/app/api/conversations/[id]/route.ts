import { requireApiUser } from "@/lib/auth/session";
import {
  deleteConversation,
  getConversationById,
} from "@/lib/services/agentService";
import { apiOk, handleRouteError } from "@/lib/http/responses";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireApiUser();
    const { id } = await params;
    const conversation = await getConversationById(user.id, id);
    return apiOk({ conversation });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireApiUser();
    const { id } = await params;
    await deleteConversation(user.id, id);
    return apiOk({ deleted: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
