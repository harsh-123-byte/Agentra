import "server-only";
import { randomBytes } from "node:crypto";
import { google } from "googleapis";
import { Types } from "mongoose";
import { serverEnv } from "@/lib/config/env";
import { decryptSecret, encryptSecret } from "@/lib/crypto/encryption";
import { signOAuthState } from "@/lib/auth/jwt";
import { connectToDatabase } from "@/lib/db/mongoose";
import { GmailConnectionModel } from "@/lib/db/models/GmailConnection";
import { AppError } from "@/lib/http/responses";

const BASE_IDENTITY_SCOPES = [
  "openid",
  "https://www.googleapis.com/auth/userinfo.email",
  "https://www.googleapis.com/auth/userinfo.profile",
];

export const GMAIL_SCOPES = [
  ...BASE_IDENTITY_SCOPES,
  "https://www.googleapis.com/auth/gmail.readonly",
  "https://www.googleapis.com/auth/gmail.send",
  "https://www.googleapis.com/auth/gmail.compose",
];

export function createGoogleOAuthClient() {
  const clientId = serverEnv.googleClientId;
  const clientSecret = serverEnv.googleClientSecret;
  if (!clientId || !clientSecret) {
    throw new AppError(
      "GOOGLE_OAUTH_NOT_CONFIGURED",
      "Google OAuth 2.0 credentials (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET) are not configured on the server.",
      503
    );
  }

  return new google.auth.OAuth2(clientId, clientSecret, serverEnv.googleRedirectUri);
}

export async function buildGoogleAuthUrl(params: {
  mode: "login" | "connect_gmail";
  userId?: string;
}): Promise<string> {
  const oauth2Client = createGoogleOAuthClient();
  const state = await signOAuthState({
    mode: params.mode,
    userId: params.userId,
    nonce: randomBytes(16).toString("hex"),
  });

  const scopes = params.mode === "connect_gmail" ? GMAIL_SCOPES : BASE_IDENTITY_SCOPES;

  return oauth2Client.generateAuthUrl({
    access_type: params.mode === "connect_gmail" ? "offline" : "online",
    prompt: params.mode === "connect_gmail" ? "consent" : "select_account",
    include_granted_scopes: true,
    scope: scopes,
    state,
  });
}

export async function getGoogleUserProfile(accessToken: string): Promise<{
  googleId: string;
  email: string;
  name: string;
  avatarUrl?: string;
}> {
  const oauth2Client = createGoogleOAuthClient();
  oauth2Client.setCredentials({ access_token: accessToken });

  const oauth2 = google.oauth2({ version: "v2", auth: oauth2Client });
  const { data } = await oauth2.userinfo.get();

  if (!data.email || !data.id) {
    throw new AppError(
      "GOOGLE_PROFILE_ERROR",
      "Unable to retrieve verified email from Google profile.",
      502
    );
  }

  return {
    googleId: data.id,
    email: data.email.toLowerCase(),
    name: data.name ?? data.email.split("@")[0],
    avatarUrl: data.picture ?? undefined,
  };
}

export async function saveGmailConnectionTokens(params: {
  userId: string;
  googleEmail: string;
  accessToken: string;
  refreshToken?: string;
  expiryDate?: number | null;
  scopes: string[];
}): Promise<void> {
  await connectToDatabase();
  const userObjectId = new Types.ObjectId(params.userId);

  const updateFields: Record<string, unknown> = {
    googleEmail: params.googleEmail.toLowerCase(),
    encryptedAccessToken: encryptSecret(params.accessToken),
    scopes: params.scopes,
    status: "connected",
    ...(params.expiryDate ? { tokenExpiry: new Date(params.expiryDate) } : {}),
  };

  if (params.refreshToken) {
    updateFields.encryptedRefreshToken = encryptSecret(params.refreshToken);
  }

  await GmailConnectionModel.findOneAndUpdate(
    { userId: userObjectId },
    { $set: updateFields },
    { upsert: true, new: true }
  );
}

export async function getAuthenticatedGmailAuth(userId: string) {
  await connectToDatabase();
  const connection = await GmailConnectionModel.findOne({
    userId: new Types.ObjectId(userId),
  });

  if (!connection || connection.status === "disconnected") {
    throw new AppError(
      "GMAIL_NOT_CONNECTED",
      "No Gmail account is connected. Connect Gmail from the Inbox or Settings page.",
      400
    );
  }

  const oauth2Client = createGoogleOAuthClient();
  const accessToken = decryptSecret(connection.encryptedAccessToken);
  const refreshToken = connection.encryptedRefreshToken
    ? decryptSecret(connection.encryptedRefreshToken)
    : undefined;

  oauth2Client.setCredentials({
    access_token: accessToken,
    refresh_token: refreshToken,
    expiry_date: connection.tokenExpiry?.getTime(),
  });

  oauth2Client.on("tokens", async (tokens) => {
    try {
      const updates: Record<string, unknown> = { status: "connected" };
      if (tokens.access_token) {
        updates.encryptedAccessToken = encryptSecret(tokens.access_token);
      }
      if (tokens.refresh_token) {
        updates.encryptedRefreshToken = encryptSecret(tokens.refresh_token);
      }
      if (tokens.expiry_date) {
        updates.tokenExpiry = new Date(tokens.expiry_date);
      }
      await GmailConnectionModel.updateOne({ _id: connection._id }, { $set: updates });
    } catch (err) {
      console.error("[Agentra] Failed to persist refreshed Gmail tokens:", err);
    }
  });

  return { oauth2Client, connection };
}
