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

  return [
    {
      id: "gmail",
      name: "Gmail",
      description:
        "Read-only Gmail integration via Google OAuth 2.0 for searching threads and analyzing email content.",
      state: gmailState,
      connectedEmail: gmail.googleEmail,
      lastSyncedAt: gmail.lastSyncedAt,
      error: !readiness.googleOAuthConfigured
        ? "GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must be set in .env.local to enable OAuth."
        : gmail.status === "expired"
          ? "Gmail OAuth token expired. Reconnect your Google account."
          : undefined,
      readOnly: true,
      supportedCapabilities: [
        "Search emails",
        "Read email details",
        "Retrieve sender and subject",
        "Retrieve email body",
        "Analyze email content",
      ],
      unsupportedCapabilities: [
        "Sending emails",
        "Deleting emails",
        "Modifying emails",
      ],
    },
  ];
}
