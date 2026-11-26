import { requireApiUser } from "@/lib/auth/session";
import { getUserDashboardSummary } from "@/lib/services/dashboardService";
import { apiOk, handleRouteError } from "@/lib/http/responses";

export async function GET() {
  try {
    const user = await requireApiUser();
    const summary = await getUserDashboardSummary(user.id);
    return apiOk(summary);
  } catch (error) {
    return handleRouteError(error);
  }
}
