export type GmailStatus = "connected" | "expired" | "disconnected";

export interface GmailConnectionDTO {
  connected: boolean;
  status: GmailStatus;
  googleEmail?: string;
  lastSyncedAt?: string;
  scopes: string[];
}

export type EmailCategory = "urgent" | "action_required" | "fyi" | "newsletter" | "other";

export interface GmailMessageDTO {
  id: string;
  gmailMessageId: string;
  threadId: string;
  from: string;
  to: string;
  subject: string;
  snippet: string;
  bodyText: string;
  receivedAt: string;
  labels: string[];
  isUnread: boolean;
  aiSummary?: string;
  aiCategory?: EmailCategory;
  aiPriority?: "low" | "medium" | "high";
  suggestedReply?: string;
  analyzedByAgentId?: string;
}

export interface EmailAnalysisResult {
  summary: string;
  category: EmailCategory;
  priority: "low" | "medium" | "high";
  suggestedReply: string;
  extractedTasks: Array<{
    title: string;
    description: string;
    priority: "low" | "medium" | "high";
  }>;
}

export interface GmailDraftInput {
  to: string;
  subject: string;
  body: string;
  threadId?: string;
  sendImmediately?: boolean;
}
