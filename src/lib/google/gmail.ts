import "server-only";
import { google, type gmail_v1 } from "googleapis";
import { getAuthenticatedGmailAuth } from "./oauth";
import type { GmailDraftInput } from "@/types/gmail";

export interface ParsedGmailMessage {
  gmailMessageId: string;
  threadId: string;
  from: string;
  replyTo?: string;
  to: string;
  subject: string;
  snippet: string;
  bodyText: string;
  receivedAt: Date;
  labels: string[];
  isUnread: boolean;
}

function getHeader(
  headers: gmail_v1.Schema$MessagePartHeader[] | undefined,
  name: string
): string {
  const match = headers?.find(
    (h) => h.name?.toLowerCase() === name.toLowerCase()
  );
  return match?.value ?? "";
}

function decodeBase64Url(data?: string | null): string {
  if (!data) return "";
  const normalized = data.replace(/-/g, "+").replace(/_/g, "/");
  return Buffer.from(normalized, "base64").toString("utf8");
}

function extractBodyText(payload?: gmail_v1.Schema$MessagePart): string {
  if (!payload) return "";

  if (payload.mimeType === "text/plain" && payload.body?.data) {
    return decodeBase64Url(payload.body.data);
  }

  if (payload.parts && payload.parts.length > 0) {
    for (const part of payload.parts) {
      const text = extractBodyText(part);
      if (text) return text;
    }
  }

  if (payload.mimeType === "text/html" && payload.body?.data) {
    return decodeBase64Url(payload.body.data)
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  if (payload.body?.data) {
    return decodeBase64Url(payload.body.data);
  }

  return "";
}

function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

function encodeRawEmail(input: GmailDraftInput): string {
  const lines = [
    `To: ${sanitizeHeaderValue(input.to)}`,
    `Subject: ${sanitizeHeaderValue(input.subject)}`,
    "Content-Type: text/plain; charset=utf-8",
    "MIME-Version: 1.0",
    "",
    input.body,
  ];
  return Buffer.from(lines.join("\r\n"), "utf8").toString("base64url");
}

export async function fetchGmailInboxMessages(
  userId: string,
  maxResults = 15
): Promise<ParsedGmailMessage[]> {
  const { oauth2Client } = await getAuthenticatedGmailAuth(userId);
  const gmail = google.gmail({ version: "v1", auth: oauth2Client });

  const listResponse = await gmail.users.messages.list({
    userId: "me",
    maxResults,
    q: "-in:spam -in:trash -in:sent -in:drafts",
  });

  const messageRefs = listResponse.data.messages ?? [];
  if (messageRefs.length === 0) {
    return [];
  }

  const detailed = await Promise.all(
    messageRefs
      .filter((ref): ref is { id: string } => Boolean(ref.id))
      .map(async (ref) => {
        const res = await gmail.users.messages.get({
          userId: "me",
          id: ref.id,
          format: "full",
        });
        const msg = res.data;
        const headers = msg.payload?.headers;
        const internalDateMs = msg.internalDate ? Number(msg.internalDate) : Date.now();
        const labels = msg.labelIds ?? [];

        return {
          gmailMessageId: msg.id ?? ref.id,
          threadId: msg.threadId ?? ref.id,
          from: getHeader(headers, "From") || "Unknown Sender",
          replyTo: getHeader(headers, "Reply-To") || undefined,
          to: getHeader(headers, "To") || "",
          subject: getHeader(headers, "Subject") || "(No Subject)",
          snippet: msg.snippet ?? "",
          bodyText: extractBodyText(msg.payload) || msg.snippet || "",
          receivedAt: new Date(Number.isFinite(internalDateMs) ? internalDateMs : Date.now()),
          labels,
          isUnread: labels.includes("UNREAD"),
        } satisfies ParsedGmailMessage;
      })
  );

  return detailed;
}

export async function createOrSendGmailMessage(
  userId: string,
  input: GmailDraftInput
): Promise<{ id: string; mode: "sent" | "draft" }> {
  const { oauth2Client } = await getAuthenticatedGmailAuth(userId);
  const gmail = google.gmail({ version: "v1", auth: oauth2Client });
  const raw = encodeRawEmail(input);

  if (input.sendImmediately) {
    const sent = await gmail.users.messages.send({
      userId: "me",
      requestBody: {
        raw,
        ...(input.threadId ? { threadId: input.threadId } : {}),
      },
    });
    return { id: sent.data.id ?? "", mode: "sent" };
  }

  const draft = await gmail.users.drafts.create({
    userId: "me",
    requestBody: {
      message: {
        raw,
        ...(input.threadId ? { threadId: input.threadId } : {}),
      },
    },
  });
  return { id: draft.data.id ?? "", mode: "draft" };
}
