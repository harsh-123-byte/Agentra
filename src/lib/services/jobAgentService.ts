import "server-only";
import { randomUUID } from "node:crypto";
import { Types } from "mongoose";
import { serverEnv } from "@/lib/config/env";
import { connectToDatabase } from "@/lib/db/mongoose";
import { EmailCacheModel } from "@/lib/db/models/EmailCache";
import { GmailConnectionModel } from "@/lib/db/models/GmailConnection";
import {
  JobApplicationModel,
  type IJobApplication,
} from "@/lib/db/models/JobApplication";
import { TaskModel } from "@/lib/db/models/Task";
import {
  createDemoTask,
  listDemoEmails,
  listDemoJobApplications,
  saveDemoEmails,
  upsertDemoJobApplication,
} from "@/lib/demo/store";
import { createOrSendGmailMessage } from "@/lib/google/gmail";
import { AppError } from "@/lib/http/responses";
import { LLMService } from "@/lib/llm/service";
import type {
  GmailMessageDTO,
  JobApplicationChannel,
  JobApplicationDTO,
  JobScanSummary,
} from "@/types/gmail";
import type { LLMProviderId } from "@/types/llm";
import { listUserLLMs, resolveLLMKeyForUser } from "./llmConfigService";
import {
  getCandidateProfile,
  isCandidateProfileReady,
} from "./profileService";

const GMAIL_SEND_SCOPE = "https://www.googleapis.com/auth/gmail.send";
const GMAIL_COMPOSE_SCOPE = "https://www.googleapis.com/auth/gmail.compose";

function toJobApplicationDTO(doc: IJobApplication): JobApplicationDTO {
  return {
    id: doc._id.toString(),
    userId: doc.userId.toString(),
    emailCacheId: doc.emailCacheId?.toString(),
    gmailMessageId: doc.gmailMessageId,
    threadId: doc.threadId,
    from: doc.from,
    emailSubject: doc.emailSubject,
    receivedAt: doc.receivedAt.toISOString(),
    jobTitle: doc.jobTitle,
    company: doc.company,
    location: doc.location,
    matchScore: doc.matchScore,
    matchReason: doc.matchReason,
    applicationChannel: doc.applicationChannel,
    recipientEmail: doc.recipientEmail,
    applicationUrl: doc.applicationUrl,
    tailoredSubject: doc.tailoredSubject,
    tailoredCoverLetter: doc.tailoredCoverLetter,
    screeningNotes: doc.screeningNotes,
    status: doc.status,
    gmailSentMessageId: doc.gmailSentMessageId,
    gmailDraftId: doc.gmailDraftId,
    appliedAt: doc.appliedAt?.toISOString(),
    errorMessage: doc.errorMessage,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

function extractCleanEmail(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const angleMatch = trimmed.match(/<([^>\s]+@[^>\s]+)>/);
  const candidate = (angleMatch ? angleMatch[1] : trimmed).trim().toLowerCase();
  const basicEmailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return basicEmailRegex.test(candidate) ? candidate : "";
}

function isAutomatedNoReply(email: string): boolean {
  if (!email) return true;
  return /^(no[-_.]?reply|donotreply|do[-_.]?not[-_.]?reply|mailer[-_.]?daemon|notifications?|bounce|automated|noreply[^@]*)@/i.test(
    email
  ) || /noreply/i.test(email);
}

function sanitizeHttpUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
  } catch {
    // ignore malformed URL
  }
  return "";
}

async function resolveScanLlm(
  userId: string,
  preferredLlmConfigId?: string
): Promise<{
  provider: LLMProviderId;
  modelName: string;
  apiKey?: string;
} | null> {
  if (preferredLlmConfigId) {
    const preferred = await resolveLLMKeyForUser(userId, preferredLlmConfigId);
    if (preferred.apiKey && preferred.provider && preferred.modelName) {
      return {
        provider: preferred.provider,
        modelName: preferred.modelName,
        apiKey: preferred.apiKey,
      };
    }
  }

  const savedLlms = await listUserLLMs(userId);
  const chosen =
    savedLlms.find((l) => l.status === "connected") ?? savedLlms[0];
  if (chosen) {
    const resolved = await resolveLLMKeyForUser(userId, chosen.id);
    if (resolved.apiKey && resolved.provider && resolved.modelName) {
      return {
        provider: resolved.provider,
        modelName: resolved.modelName,
        apiKey: resolved.apiKey,
      };
    }
  }

  if (serverEnv.geminiApiKey) {
    return {
      provider: "gemini",
      modelName: "gemini-3.5-flash-lite",
      apiKey: serverEnv.geminiApiKey,
    };
  }

  if (serverEnv.openaiApiKey) {
    return {
      provider: "openai",
      modelName: "gpt-4o-mini",
      apiKey: serverEnv.openaiApiKey,
    };
  }

  return null;
}

export async function listJobApplications(
  userId: string
): Promise<JobApplicationDTO[]> {
  if (!serverEnv.mongodbUri) {
    return listDemoJobApplications(userId);
  }
  await connectToDatabase();
  if (!Types.ObjectId.isValid(userId)) {
    throw new AppError("INVALID_ID", "User ID is invalid.", 400);
  }
  const docs = await JobApplicationModel.find({
    userId: new Types.ObjectId(userId),
  })
    .sort({ receivedAt: -1, createdAt: -1 })
    .limit(50);

  return docs.map(toJobApplicationDTO);
}

export async function processUserEmailsForJobOpenings(
  userId: string,
  options?: { onlyUnscanned?: boolean; maxEmails?: number }
): Promise<JobScanSummary> {
  const onlyUnscanned = options?.onlyUnscanned ?? true;
  const maxEmails = options?.maxEmails ?? 8;

  const profile = await getCandidateProfile(userId);
  if (!isCandidateProfileReady(profile)) {
    return {
      scannedCount: 0,
      detectedJobsCount: 0,
      autoAppliedCount: 0,
      draftedCount: 0,
      queuedCount: 0,
      skippedLowMatchCount: 0,
      reason:
        "Complete your Candidate Profile (full name plus skills, summary, or resume) before scanning for job openings.",
    };
  }

  const llm = await resolveScanLlm(userId, profile.preferredLlmConfigId);
  if (!llm) {
    return {
      scannedCount: 0,
      detectedJobsCount: 0,
      autoAppliedCount: 0,
      draftedCount: 0,
      queuedCount: 0,
      skippedLowMatchCount: 0,
      reason: "Configure a Gemini or OpenAI API key in LLMs to scan job emails.",
    };
  }

  let candidateEmails: Array<{
    cacheId?: string;
    gmailMessageId: string;
    threadId: string;
    from: string;
    replyTo?: string;
    subject: string;
    snippet: string;
    bodyText: string;
    receivedAt: Date;
  }> = [];

  let grantedScopes: string[] = [];

  if (!serverEnv.mongodbUri) {
    const demoEmails = listDemoEmails(userId);
    const existingApps = new Set(
      listDemoJobApplications(userId).map((a) => a.gmailMessageId)
    );
    candidateEmails = demoEmails
      .filter((e) => !existingApps.has(e.gmailMessageId))
      .filter((e) => (onlyUnscanned ? !e.jobScanCompleted : true))
      .slice(0, maxEmails)
      .map((e) => ({
        cacheId: e.id,
        gmailMessageId: e.gmailMessageId,
        threadId: e.threadId,
        from: e.from,
        replyTo: e.replyTo,
        subject: e.subject,
        snippet: e.snippet,
        bodyText: e.bodyText || e.snippet,
        receivedAt: new Date(e.receivedAt),
      }));
  } else {
    await connectToDatabase();
    const userObjId = new Types.ObjectId(userId);
    const [existingApps, gmailConn, cachedDocs] = await Promise.all([
      JobApplicationModel.find({ userId: userObjId }).select("gmailMessageId"),
      GmailConnectionModel.findOne({ userId: userObjId }).select("scopes status"),
      EmailCacheModel.find({
        userId: userObjId,
        ...(onlyUnscanned ? { jobScanCompleted: { $ne: true } } : {}),
      })
        .sort({ receivedAt: -1 })
        .limit(maxEmails),
    ]);

    grantedScopes =
      gmailConn?.status === "connected" ? gmailConn.scopes ?? [] : [];
    const existingSet = new Set(existingApps.map((a) => a.gmailMessageId));

    candidateEmails = cachedDocs
      .filter((doc) => !existingSet.has(doc.gmailMessageId))
      .map((doc) => ({
        cacheId: doc._id.toString(),
        gmailMessageId: doc.gmailMessageId,
        threadId: doc.threadId,
        from: doc.from,
        replyTo: doc.replyTo,
        subject: doc.subject,
        snippet: doc.snippet,
        bodyText: doc.bodyText || doc.snippet,
        receivedAt: doc.receivedAt,
      }));
  }

  const hasSendScope = grantedScopes.includes(GMAIL_SEND_SCOPE);
  const hasComposeScope =
    hasSendScope || grantedScopes.includes(GMAIL_COMPOSE_SCOPE);

  const summary: JobScanSummary = {
    scannedCount: 0,
    detectedJobsCount: 0,
    autoAppliedCount: 0,
    draftedCount: 0,
    queuedCount: 0,
    skippedLowMatchCount: 0,
  };

  let failedCount = 0;
  let firstFailureReason = "";

  const scanOneEmail = async (email: (typeof candidateEmails)[number]) => {
    summary.scannedCount += 1;

    try {
      const { analysis } = await LLMService.analyzeJobOpeningEmail({
        provider: llm.provider,
        model: llm.modelName,
        apiKey: llm.apiKey,
        profile,
        from: email.from,
        replyTo: email.replyTo,
        subject: email.subject,
        bodyText: email.bodyText,
      });

      await markEmailJobScanned(userId, email.gmailMessageId);

      if (!analysis.isJobOpening) {
        return;
      }

      summary.detectedJobsCount += 1;

      if (analysis.matchScore < profile.minMatchScore) {
        summary.skippedLowMatchCount += 1;
        return;
      }

      const cleanRecipient = extractCleanEmail(analysis.recipientEmail);
      const cleanUrl = sanitizeHttpUrl(analysis.applicationUrl);

      let channel: JobApplicationChannel = analysis.applicationChannel;
      const validDirectEmail =
        cleanRecipient && !isAutomatedNoReply(cleanRecipient)
          ? cleanRecipient
          : "";

      if (channel === "email_reply" && !validDirectEmail) {
        channel = cleanUrl ? "external_portal" : "none";
      } else if (channel === "external_portal" && !cleanUrl && validDirectEmail) {
        channel = "email_reply";
      }

      const subjectLine =
        analysis.tailoredSubject.trim() ||
        `Application for ${analysis.jobTitle || email.subject} - ${profile.fullName}`;
      const coverLetter = analysis.tailoredCoverLetter.trim();

      let status: JobApplicationDTO["status"] = "pending_approval";
      let gmailSentMessageId: string | undefined;
      let gmailDraftId: string | undefined;
      let appliedAt: Date | undefined;
      let errorMessage: string | undefined;

      if (channel === "external_portal") {
        status = "portal_action_required";
        summary.queuedCount += 1;
        await createJobFollowupTask(userId, {
          sourceEmailId: email.gmailMessageId,
          title: `Apply via portal: ${analysis.jobTitle || email.subject} (${analysis.company})`,
          description: [
            `Match Score: ${analysis.matchScore}% — ${analysis.matchReason}`,
            cleanUrl ? `Apply Link: ${cleanUrl}` : "",
            analysis.screeningNotes ? `Notes:\n${analysis.screeningNotes}` : "",
          ]
            .filter(Boolean)
            .join("\n\n"),
          priority: analysis.matchScore >= 80 ? "high" : "medium",
          status: "todo",
        });
      } else if (
        profile.autoApplyEnabled &&
        profile.applicationMode === "auto_send_email" &&
        channel === "email_reply" &&
        validDirectEmail
      ) {
        if (!serverEnv.mongodbUri) {
          status = "applied_email";
          appliedAt = new Date();
          gmailSentMessageId = `demo-sent-${randomUUID().slice(0, 8)}`;
          summary.autoAppliedCount += 1;
        } else if (!hasSendScope) {
          status = "pending_approval";
          errorMessage =
            "Reconnect Gmail from Tools or Jobs to grant Send permission (gmail.send) for automatic sending.";
          summary.queuedCount += 1;
        } else {
          try {
            const sent = await createOrSendGmailMessage(userId, {
              to: validDirectEmail,
              subject: subjectLine,
              body: coverLetter,
              threadId: email.threadId,
              sendImmediately: true,
            });
            status = "applied_email";
            gmailSentMessageId = sent.id;
            appliedAt = new Date();
            summary.autoAppliedCount += 1;
            await createJobFollowupTask(userId, {
              sourceEmailId: email.gmailMessageId,
              title: `Follow up: Applied to ${analysis.jobTitle || email.subject} (${analysis.company})`,
              description: `Sent application via Gmail to ${validDirectEmail}.\nMatch: ${analysis.matchScore}% — ${analysis.matchReason}`,
              priority: "medium",
              status: "in_progress",
            });
          } catch (sendErr) {
            status = "failed";
            errorMessage =
              sendErr instanceof Error
                ? sendErr.message
                : "Failed to send application email.";
            summary.queuedCount += 1;
          }
        }
      } else if (
        profile.autoApplyEnabled &&
        profile.applicationMode === "draft_and_approve" &&
        channel === "email_reply" &&
        validDirectEmail &&
        serverEnv.mongodbUri &&
        hasComposeScope
      ) {
        try {
          const draft = await createOrSendGmailMessage(userId, {
            to: validDirectEmail,
            subject: subjectLine,
            body: coverLetter,
            threadId: email.threadId,
            sendImmediately: false,
          });
          status = "draft_created";
          gmailDraftId = draft.id;
          summary.draftedCount += 1;
        } catch {
          status = "pending_approval";
          summary.queuedCount += 1;
        }
      } else {
        status = "pending_approval";
        summary.queuedCount += 1;
      }

      await saveJobApplicationRecord(userId, {
        emailCacheId: email.cacheId,
        gmailMessageId: email.gmailMessageId,
        threadId: email.threadId,
        from: email.from,
        emailSubject: email.subject,
        receivedAt: email.receivedAt,
        jobTitle: analysis.jobTitle || email.subject,
        company: analysis.company || "Unknown Company",
        location: analysis.location || "Remote / Unspecified",
        matchScore: analysis.matchScore,
        matchReason: analysis.matchReason,
        applicationChannel: channel,
        recipientEmail: validDirectEmail || undefined,
        applicationUrl: cleanUrl || undefined,
        tailoredSubject: subjectLine,
        tailoredCoverLetter: coverLetter,
        screeningNotes: analysis.screeningNotes,
        status,
        gmailSentMessageId,
        gmailDraftId,
        appliedAt,
        errorMessage,
      });
    } catch (err) {
      failedCount += 1;
      const msg = err instanceof Error ? err.message : String(err);
      if (!firstFailureReason) firstFailureReason = msg;
      console.error(
        `[Agentra] Job scan failed for message ${email.gmailMessageId}:`,
        err
      );
    }
  };

  const BATCH_SIZE = 4;
  for (let i = 0; i < candidateEmails.length; i += BATCH_SIZE) {
    await Promise.all(candidateEmails.slice(i, i + BATCH_SIZE).map(scanOneEmail));
  }

  if (failedCount > 0 && summary.detectedJobsCount === 0) {
    summary.reason = `${failedCount} email(s) could not be scanned: ${firstFailureReason.slice(0, 160)}`;
  }

  return summary;
}

async function markEmailJobScanned(
  userId: string,
  gmailMessageId: string
): Promise<void> {
  if (!serverEnv.mongodbUri) {
    const emails: GmailMessageDTO[] = listDemoEmails(userId);
    saveDemoEmails(
      userId,
      emails.map((e) =>
        e.gmailMessageId === gmailMessageId ? { ...e, jobScanCompleted: true } : e
      )
    );
    return;
  }
  await EmailCacheModel.updateOne(
    { userId: new Types.ObjectId(userId), gmailMessageId },
    { $set: { jobScanCompleted: true } }
  );
}

async function createJobFollowupTask(
  userId: string,
  input: {
    sourceEmailId: string;
    title: string;
    description: string;
    priority: "low" | "medium" | "high";
    status: "todo" | "in_progress" | "done";
  }
): Promise<void> {
  if (!serverEnv.mongodbUri) {
    createDemoTask(userId, input);
    return;
  }
  await TaskModel.create({
    userId: new Types.ObjectId(userId),
    sourceEmailId: input.sourceEmailId,
    title: input.title.slice(0, 200),
    description: input.description.slice(0, 2000),
    priority: input.priority,
    status: input.status,
  });
}

async function saveJobApplicationRecord(
  userId: string,
  data: {
    emailCacheId?: string;
    gmailMessageId: string;
    threadId: string;
    from: string;
    emailSubject: string;
    receivedAt: Date;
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
    status: JobApplicationDTO["status"];
    gmailSentMessageId?: string;
    gmailDraftId?: string;
    appliedAt?: Date;
    errorMessage?: string;
  }
): Promise<JobApplicationDTO> {
  const ts = new Date().toISOString();
  if (!serverEnv.mongodbUri) {
    return upsertDemoJobApplication(userId, {
      id: `job-${randomUUID().slice(0, 8)}`,
      userId,
      emailCacheId: data.emailCacheId,
      gmailMessageId: data.gmailMessageId,
      threadId: data.threadId,
      from: data.from,
      emailSubject: data.emailSubject,
      receivedAt: data.receivedAt.toISOString(),
      jobTitle: data.jobTitle,
      company: data.company,
      location: data.location,
      matchScore: data.matchScore,
      matchReason: data.matchReason,
      applicationChannel: data.applicationChannel,
      recipientEmail: data.recipientEmail,
      applicationUrl: data.applicationUrl,
      tailoredSubject: data.tailoredSubject,
      tailoredCoverLetter: data.tailoredCoverLetter,
      screeningNotes: data.screeningNotes,
      status: data.status,
      gmailSentMessageId: data.gmailSentMessageId,
      gmailDraftId: data.gmailDraftId,
      appliedAt: data.appliedAt?.toISOString(),
      errorMessage: data.errorMessage,
      createdAt: ts,
      updatedAt: ts,
    });
  }

  const userObjId = new Types.ObjectId(userId);
  const doc = await JobApplicationModel.findOneAndUpdate(
    { userId: userObjId, gmailMessageId: data.gmailMessageId },
    {
      $set: {
        emailCacheId:
          data.emailCacheId && Types.ObjectId.isValid(data.emailCacheId)
            ? new Types.ObjectId(data.emailCacheId)
            : undefined,
        threadId: data.threadId,
        from: data.from,
        emailSubject: data.emailSubject,
        receivedAt: data.receivedAt,
        jobTitle: data.jobTitle,
        company: data.company,
        location: data.location,
        matchScore: data.matchScore,
        matchReason: data.matchReason,
        applicationChannel: data.applicationChannel,
        recipientEmail: data.recipientEmail,
        applicationUrl: data.applicationUrl,
        tailoredSubject: data.tailoredSubject,
        tailoredCoverLetter: data.tailoredCoverLetter,
        screeningNotes: data.screeningNotes,
        status: data.status,
        gmailSentMessageId: data.gmailSentMessageId,
        gmailDraftId: data.gmailDraftId,
        appliedAt: data.appliedAt,
        errorMessage: data.errorMessage,
      },
    },
    { upsert: true, new: true }
  );
  return toJobApplicationDTO(doc);
}

export async function actOnJobApplication(
  userId: string,
  applicationId: string,
  input: {
    action: "send" | "draft" | "mark_applied" | "skip";
    recipientEmail?: string;
    tailoredSubject?: string;
    tailoredCoverLetter?: string;
  }
): Promise<JobApplicationDTO> {
  if (!serverEnv.mongodbUri) {
    const existing = listDemoJobApplications(userId).find(
      (a) => a.id === applicationId
    );
    if (!existing) {
      throw new AppError("NOT_FOUND", "Job application not found.", 404);
    }

    const updated: JobApplicationDTO = {
      ...existing,
      recipientEmail: input.recipientEmail ?? existing.recipientEmail,
      tailoredSubject: input.tailoredSubject ?? existing.tailoredSubject,
      tailoredCoverLetter:
        input.tailoredCoverLetter ?? existing.tailoredCoverLetter,
      updatedAt: new Date().toISOString(),
    };

    if (input.action === "send") {
      if (!updated.recipientEmail) {
        throw new AppError("BAD_REQUEST", "Recipient email is required to send.", 400);
      }
      updated.status = "applied_email";
      updated.appliedAt = new Date().toISOString();
      updated.gmailSentMessageId = `demo-sent-${randomUUID().slice(0, 8)}`;
      updated.errorMessage = undefined;
    } else if (input.action === "draft") {
      updated.status = "draft_created";
      updated.gmailDraftId = `demo-draft-${randomUUID().slice(0, 8)}`;
      updated.errorMessage = undefined;
    } else if (input.action === "mark_applied") {
      updated.status = "applied_manual";
      updated.appliedAt = new Date().toISOString();
    } else {
      updated.status = "skipped";
    }

    return upsertDemoJobApplication(userId, updated);
  }

  await connectToDatabase();
  if (!Types.ObjectId.isValid(applicationId) || !Types.ObjectId.isValid(userId)) {
    throw new AppError("INVALID_ID", "Invalid application or user ID.", 400);
  }

  const userObjId = new Types.ObjectId(userId);
  const doc = await JobApplicationModel.findOne({
    _id: new Types.ObjectId(applicationId),
    userId: userObjId,
  });

  if (!doc) {
    throw new AppError("NOT_FOUND", "Job application not found.", 404);
  }

  if (input.recipientEmail !== undefined) {
    doc.recipientEmail = extractCleanEmail(input.recipientEmail) || input.recipientEmail.trim();
  }
  if (input.tailoredSubject !== undefined) {
    doc.tailoredSubject = input.tailoredSubject.trim();
  }
  if (input.tailoredCoverLetter !== undefined) {
    doc.tailoredCoverLetter = input.tailoredCoverLetter.trim();
  }

  if (input.action === "skip") {
    doc.status = "skipped";
    await doc.save();
    return toJobApplicationDTO(doc);
  }

  if (input.action === "mark_applied") {
    doc.status = "applied_manual";
    doc.appliedAt = new Date();
    doc.errorMessage = undefined;
    await doc.save();
    return toJobApplicationDTO(doc);
  }

  const recipient = extractCleanEmail(doc.recipientEmail ?? "");
  if (!recipient) {
    throw new AppError(
      "INVALID_RECIPIENT",
      "A valid recruiter email address is required to send or draft via Gmail.",
      400
    );
  }

  const gmailConn = await GmailConnectionModel.findOne({ userId: userObjId }).select(
    "scopes status"
  );
  if (!gmailConn || gmailConn.status !== "connected") {
    throw new AppError(
      "GMAIL_NOT_CONNECTED",
      "Connect Gmail first from Tools or Jobs.",
      400
    );
  }

  const hasSend = gmailConn.scopes.includes(GMAIL_SEND_SCOPE);
  const hasCompose = hasSend || gmailConn.scopes.includes(GMAIL_COMPOSE_SCOPE);

  if (input.action === "send" && !hasSend) {
    throw new AppError(
      "GMAIL_SCOPE_MISSING",
      "Your current Gmail connection is read-only. Reconnect Gmail from Tools or Jobs to grant Send permission.",
      403
    );
  }

  if (input.action === "draft" && !hasCompose) {
    throw new AppError(
      "GMAIL_SCOPE_MISSING",
      "Your current Gmail connection is read-only. Reconnect Gmail from Tools or Jobs to grant Draft/Send permission.",
      403
    );
  }

  const res = await createOrSendGmailMessage(userId, {
    to: recipient,
    subject: doc.tailoredSubject || `Application for ${doc.jobTitle}`,
    body: doc.tailoredCoverLetter,
    threadId: doc.threadId,
    sendImmediately: input.action === "send",
  });

  if (input.action === "send") {
    doc.status = "applied_email";
    doc.gmailSentMessageId = res.id;
    doc.appliedAt = new Date();
  } else {
    doc.status = "draft_created";
    doc.gmailDraftId = res.id;
  }
  doc.errorMessage = undefined;
  await doc.save();
  return toJobApplicationDTO(doc);
}
