import "server-only";
import { Types } from "mongoose";
import { serverEnv } from "@/lib/config/env";
import { connectToDatabase } from "@/lib/db/mongoose";
import { EmailCacheModel, type IEmailCache } from "@/lib/db/models/EmailCache";
import { GmailConnectionModel } from "@/lib/db/models/GmailConnection";
import { AgentModel } from "@/lib/db/models/Agent";
import { TaskModel } from "@/lib/db/models/Task";
import {
  createDemoTask,
  getDemoAgentById,
  getDemoGmailStatus,
  listDemoEmails,
  saveDemoEmails,
  setDemoGmailStatus,
} from "@/lib/demo/store";
import {
  createOrSendGmailMessage,
  fetchGmailInboxMessages,
} from "@/lib/google/gmail";
import { LLMService } from "@/lib/llm/service";
import { AppError } from "@/lib/http/responses";
import type {
  GmailConnectionDTO,
  GmailDraftInput,
  GmailMessageDTO,
  JobScanSummary,
} from "@/types/gmail";
import type { LLMProviderId } from "@/types/llm";
import { getCandidateProfile, isCandidateProfileReady } from "./profileService";
import { processUserEmailsForJobOpenings } from "./jobAgentService";

function toEmailDTO(doc: IEmailCache): GmailMessageDTO {
  return {
    id: doc._id.toString(),
    gmailMessageId: doc.gmailMessageId,
    threadId: doc.threadId,
    from: doc.from,
    replyTo: doc.replyTo,
    to: doc.to,
    subject: doc.subject,
    snippet: doc.snippet,
    bodyText: doc.bodyText,
    receivedAt: doc.receivedAt.toISOString(),
    labels: doc.labels,
    isUnread: doc.isUnread,
    aiSummary: doc.aiSummary,
    aiCategory: doc.aiCategory,
    aiPriority: doc.aiPriority,
    suggestedReply: doc.suggestedReply,
    analyzedByAgentId: doc.analyzedByAgentId?.toString(),
    jobScanCompleted: doc.jobScanCompleted,
  };
}

export async function getGmailConnectionStatus(
  userId: string
): Promise<GmailConnectionDTO> {
  if (!serverEnv.mongodbUri) {
    return getDemoGmailStatus(userId);
  }
  await connectToDatabase();
  const connection = await GmailConnectionModel.findOne({
    userId: new Types.ObjectId(userId),
  });

  if (!connection || connection.status === "disconnected") {
    return {
      connected: false,
      status: "disconnected",
      scopes: [],
    };
  }

  return {
    connected: connection.status === "connected",
    status: connection.status,
    googleEmail: connection.googleEmail,
    lastSyncedAt: connection.lastSyncedAt?.toISOString(),
    scopes: connection.scopes,
  };
}

export async function disconnectGmail(userId: string): Promise<void> {
  if (!serverEnv.mongodbUri) {
    setDemoGmailStatus(userId, {
      connected: false,
      status: "disconnected",
      scopes: [],
    });
    return;
  }
  await connectToDatabase();
  const userObjId = new Types.ObjectId(userId);
  await GmailConnectionModel.deleteOne({ userId: userObjId });
}

export async function listCachedEmails(userId: string): Promise<GmailMessageDTO[]> {
  if (!serverEnv.mongodbUri) {
    return listDemoEmails(userId);
  }
  await connectToDatabase();
  const emails = await EmailCacheModel.find({
    userId: new Types.ObjectId(userId),
  })
    .sort({ receivedAt: -1 })
    .limit(50);

  return emails.map(toEmailDTO);
}

export async function syncUserGmailInbox(
  userId: string,
  maxResults = 15,
  options?: { skipJobScan?: boolean }
): Promise<{ messages: GmailMessageDTO[]; jobScanSummary?: JobScanSummary }> {
  if (!serverEnv.mongodbUri) {
    throw new AppError(
      "GMAIL_NOT_CONNECTED",
      "Connect MongoDB Atlas and Google OAuth 2.0 in .env.local to sync Gmail.",
      400
    );
  }
  await connectToDatabase();
  const userObjId = new Types.ObjectId(userId);
  const fetched = await fetchGmailInboxMessages(userId, maxResults);

  for (const msg of fetched) {
    await EmailCacheModel.findOneAndUpdate(
      { userId: userObjId, gmailMessageId: msg.gmailMessageId },
      {
        $set: {
          threadId: msg.threadId,
          from: msg.from,
          replyTo: msg.replyTo ?? "",
          to: msg.to,
          subject: msg.subject,
          snippet: msg.snippet,
          bodyText: msg.bodyText,
          receivedAt: msg.receivedAt,
          labels: msg.labels,
          isUnread: msg.isUnread,
        },
      },
      { upsert: true, new: true }
    );
  }

  await GmailConnectionModel.updateOne(
    { userId: userObjId },
    { $set: { lastSyncedAt: new Date(), status: "connected" } }
  );

  let jobScanSummary: JobScanSummary | undefined;
  if (!options?.skipJobScan) {
    const profile = await getCandidateProfile(userId);
    if (profile.autoScanOnSync && isCandidateProfileReady(profile)) {
      jobScanSummary = await processUserEmailsForJobOpenings(userId, {
        onlyUnscanned: true,
        maxEmails: 8,
      });
    }
  }

  const messages = await listCachedEmails(userId);
  return { messages, jobScanSummary };
}

export async function analyzeCachedEmail(params: {
  userId: string;
  emailId: string;
  agentId?: string;
  provider?: LLMProviderId;
  model?: string;
  createTasks?: boolean;
}): Promise<{ email: GmailMessageDTO; createdTasksCount: number }> {
  if (!serverEnv.mongodbUri) {
    const emails = listDemoEmails(params.userId);
    const target = emails.find((e) => e.id === params.emailId);
    if (!target) {
      throw new AppError("NOT_FOUND", "Email message not found.", 404);
    }

    const agent = params.agentId
      ? getDemoAgentById(params.userId, params.agentId)
      : null;
    const provider = params.provider ?? agent?.provider ?? "gemini";
    const model = params.model ?? agent?.modelName ?? "gemini-3.5-flash-lite";

    const { analysis } = await LLMService.analyzeEmail({
      provider,
      model,
      systemPrompt: agent?.systemPrompt,
      from: target.from,
      subject: target.subject,
      bodyText: target.bodyText || target.snippet,
    });

    const updatedEmail: GmailMessageDTO = {
      ...target,
      aiSummary: analysis.summary,
      aiCategory: analysis.category,
      aiPriority: analysis.priority,
      suggestedReply: analysis.suggestedReply,
      analyzedByAgentId: agent?.id,
    };

    saveDemoEmails(
      params.userId,
      emails.map((e) => (e.id === target.id ? updatedEmail : e))
    );

    let createdTasksCount = 0;
    if (params.createTasks !== false && analysis.extractedTasks.length > 0) {
      for (const t of analysis.extractedTasks) {
        createDemoTask(params.userId, {
          title: t.title,
          description: t.description,
          priority: t.priority,
          sourceEmailId: target.gmailMessageId,
          agentId: agent?.id,
        });
      }
      createdTasksCount = analysis.extractedTasks.length;
    }

    return { email: updatedEmail, createdTasksCount };
  }

  await connectToDatabase();
  const userObjId = new Types.ObjectId(params.userId);
  if (!Types.ObjectId.isValid(params.emailId)) {
    throw new AppError("INVALID_ID", "Email ID is invalid.", 400);
  }

  const email = await EmailCacheModel.findOne({
    _id: new Types.ObjectId(params.emailId),
    userId: userObjId,
  });

  if (!email) {
    throw new AppError("NOT_FOUND", "Email message not found.", 404);
  }

  let provider: LLMProviderId = params.provider ?? "gemini";
  let model = params.model ?? "gemini-3.5-flash-lite";
  let systemPrompt: string | undefined;
  let resolvedAgentId: Types.ObjectId | undefined;

  if (params.agentId) {
    if (!Types.ObjectId.isValid(params.agentId)) {
      throw new AppError("INVALID_ID", "Agent ID is invalid.", 400);
    }
    const agent = await AgentModel.findOne({
      _id: new Types.ObjectId(params.agentId),
      userId: userObjId,
    });
    if (!agent) {
      throw new AppError("NOT_FOUND", "Agent not found.", 404);
    }
    provider = params.provider ?? agent.provider;
    model = params.model ?? agent.modelName;
    systemPrompt = agent.systemPrompt;
    resolvedAgentId = agent._id;
  }

  const { analysis } = await LLMService.analyzeEmail({
    provider,
    model,
    systemPrompt,
    from: email.from,
    subject: email.subject,
    bodyText: email.bodyText || email.snippet,
  });

  email.aiSummary = analysis.summary;
  email.aiCategory = analysis.category;
  email.aiPriority = analysis.priority;
  email.suggestedReply = analysis.suggestedReply;
  if (resolvedAgentId) {
    email.analyzedByAgentId = resolvedAgentId;
  }
  await email.save();

  if (resolvedAgentId) {
    await AgentModel.updateOne(
      { _id: resolvedAgentId, userId: userObjId },
      { $inc: { runCount: 1 }, $set: { lastRunAt: new Date() } }
    );
  }

  let createdTasksCount = 0;
  if (params.createTasks !== false && analysis.extractedTasks.length > 0) {
    await TaskModel.insertMany(
      analysis.extractedTasks.map((t) => ({
        userId: userObjId,
        agentId: resolvedAgentId,
        sourceEmailId: email.gmailMessageId,
        title: t.title.slice(0, 200),
        description: t.description.slice(0, 2000),
        priority: t.priority,
        status: "todo",
      }))
    );
    createdTasksCount = analysis.extractedTasks.length;
  }

  return {
    email: toEmailDTO(email),
    createdTasksCount,
  };
}

export async function dispatchGmailDraftOrSend(
  userId: string,
  input: GmailDraftInput
): Promise<{ id: string; mode: "sent" | "draft" }> {
  if (!serverEnv.mongodbUri || !serverEnv.googleClientId) {
    return {
      id: `demo-${Date.now()}`,
      mode: input.sendImmediately ? "sent" : "draft",
    };
  }
  return createOrSendGmailMessage(userId, input);
}
