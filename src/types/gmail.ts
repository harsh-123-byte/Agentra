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
  replyTo?: string;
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
  jobScanCompleted?: boolean;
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

export type JobApplicationMode = "draft_and_approve" | "auto_send_email";

export type JobApplicationChannel = "email_reply" | "external_portal" | "none";

export type JobApplicationStatus =
  | "pending_approval"
  | "draft_created"
  | "applied_email"
  | "portal_action_required"
  | "applied_manual"
  | "skipped"
  | "failed";

export interface CandidateProfileDTO {
  userId: string;
  fullName: string;
  email: string;
  phone: string;
  location: string;
  headline: string;
  targetRoles: string[];
  yearsOfExperience: number;
  skills: string[];
  summary: string;
  resumeText: string;
  linkedinUrl: string;
  githubUrl: string;
  portfolioUrl: string;
  preferredLlmConfigId?: string;
  autoScanOnSync: boolean;
  autoApplyEnabled: boolean;
  applicationMode: JobApplicationMode;
  minMatchScore: number;
  updatedAt: string;
}

export interface UpsertCandidateProfileInput {
  fullName?: string;
  email?: string;
  phone?: string;
  location?: string;
  headline?: string;
  targetRoles?: string[];
  yearsOfExperience?: number;
  skills?: string[];
  summary?: string;
  resumeText?: string;
  linkedinUrl?: string;
  githubUrl?: string;
  portfolioUrl?: string;
  preferredLlmConfigId?: string;
  autoScanOnSync?: boolean;
  autoApplyEnabled?: boolean;
  applicationMode?: JobApplicationMode;
  minMatchScore?: number;
}

export interface JobOpportunityAnalysis {
  isJobOpening: boolean;
  jobTitle: string;
  company: string;
  location: string;
  matchScore: number;
  matchReason: string;
  applicationChannel: JobApplicationChannel;
  recipientEmail: string;
  applicationUrl: string;
  tailoredSubject: string;
  tailoredCoverLetter: string;
  screeningNotes: string;
}

export interface JobApplicationDTO {
  id: string;
  userId: string;
  emailCacheId?: string;
  gmailMessageId: string;
  threadId: string;
  from: string;
  emailSubject: string;
  receivedAt: string;
  jobTitle: string;
  company: string;
  location: string;
  matchScore: number;
  matchReason: string;
  applicationChannel: JobApplicationChannel;
  recipientEmail?: string;
  applicationUrl?: string;
  tailoredSubject: string;
  tailoredCoverLetter: string;
  screeningNotes?: string;
  status: JobApplicationStatus;
  gmailSentMessageId?: string;
  gmailDraftId?: string;
  appliedAt?: string;
  errorMessage?: string;
  createdAt: string;
  updatedAt: string;
}

export interface JobScanSummary {
  scannedCount: number;
  detectedJobsCount: number;
  autoAppliedCount: number;
  draftedCount: number;
  queuedCount: number;
  skippedLowMatchCount: number;
  reason?: string;
}
