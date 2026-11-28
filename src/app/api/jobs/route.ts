import { requireApiUser } from "@/lib/auth/session";
import { listJobApplications } from "@/lib/services/jobAgentService";
import { getCandidateProfile } from "@/lib/services/profileService";
import { getGmailConnectionStatus } from "@/lib/services/inboxService";
import { apiOk, handleRouteError } from "@/lib/http/responses";

export async function GET() {
  try {
    const user = await requireApiUser();
    const [applications, profile, gmail] = await Promise.all([
      listJobApplications(user.id),
      getCandidateProfile(user.id),
      getGmailConnectionStatus(user.id),
    ]);
    return apiOk({ applications, profile, gmail });
  } catch (error) {
    return handleRouteError(error);
  }
}
