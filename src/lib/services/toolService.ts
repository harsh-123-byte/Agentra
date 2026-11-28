import "server-only";
import { getIntegrationReadiness } from "@/lib/config/env";
import { getGmailConnectionStatus } from "./inboxService";
import type { ToolIntegrationDTO, ToolIntegrationState } from "@/types/agent";

export async function listUserToolIntegrations(
  userId: string
): Promise<ToolIntegrationDTO[]> {
  const readiness = getIntegrationReadiness();
  const gmail = await getGmailConnectionStatus(userId);

  let gmailState: ToolIntegrationState = "not_connected";
  if (!readiness.googleOAuthConfigured) {
    gmailState = "configuration_required";
  } else if (gmail.connected) {
    gmailState = "connected";
  } else if (gmail.status === "expired") {
    gmailState = "failed";
  }

  const hasSendScope = gmail.scopes.includes(
    "https://www.googleapis.com/auth/gmail.send"
  );

  let errorMsg: string | undefined;
  if (!readiness.googleOAuthConfigured) {
    errorMsg =
      "GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must be set in .env.local to enable OAuth.";
  } else if (gmail.status === "expired") {
    errorMsg = "Gmail OAuth token expired. Reconnect your Google account.";
  } else if (gmail.connected && !hasSendScope) {
    errorMsg =
      "Read-only access is active. Reconnect Gmail to grant Send & Draft permissions for Job Auto-Apply.";
  }

  return [
    {
      id: "gmail",
      name: "Gmail",
      description:
        "Gmail integration via Google OAuth 2.0 for reading emails, analyzing job openings against your Candidate Profile, and drafting or sending applications.",
      state: gmailState,
      connectedEmail: gmail.googleEmail,
      lastSyncedAt: gmail.lastSyncedAt,
      error: errorMsg,
      readOnly: !hasSendScope,
      supportedCapabilities: [
        "Search & read inbox emails",
        "AI triage & email summarization",
        "Detect job openings & match Candidate Profile",
        "Create Gmail application drafts",
        ...(hasSendScope ? ["Send approved or auto-apply emails via Gmail"] : []),
      ],
      unsupportedCapabilities: [
        "Deleting emails",
        "Modifying labels or inbox settings",
        "Submitting third-party web portal forms automatically",
        ...(!hasSendScope
          ? ["Sending emails (reconnect Gmail to grant gmail.send)"]
          : []),
      ],
    },
  ];
}
