import "server-only";
import { Types } from "mongoose";
import { serverEnv } from "@/lib/config/env";
import { connectToDatabase } from "@/lib/db/mongoose";
import { AgentModel, type IAgent } from "@/lib/db/models/Agent";
import { ConversationModel, type IConversation } from "@/lib/db/models/Conversation";
import { ExecutionModel } from "@/lib/db/models/Execution";
import { LLMConfigModel } from "@/lib/db/models/LLMConfig";
import { MemoryModel } from "@/lib/db/models/Memory";
import { SkillModel } from "@/lib/db/models/Skill";
import {
  appendDemoConversationTurn,
  createDemoAgent,
  deleteDemoAgent,
  deleteDemoConversation,
  getDemoAgentById,
  getDemoConversationById,
  listDemoAgents,
  listDemoConversations,
  listDemoMemories,
  listDemoSkills,
  saveDemoExecution,
  updateDemoAgent,
} from "@/lib/demo/store";
import { fetchGmailInboxMessages } from "@/lib/google/gmail";
import { LLMService } from "@/lib/llm/service";
import { resolveLLMKeyForUser } from "./llmConfigService";
import { getGmailConnectionStatus, listCachedEmails } from "./inboxService";
import { getCandidateProfile, isCandidateProfileReady } from "./profileService";
import { listJobApplications } from "./jobAgentService";
import { toExecutionDTO } from "./executionService";
import { AppError } from "@/lib/http/responses";
import type {
  AgentDTO,
  ConversationDTO,
  CreateAgentInput,
  ExecutionDTO,
  ExecutionStepDTO,
  ExecutionToolCallDTO,
  UpdateAgentInput,
} from "@/types/agent";
import type { LLMProviderId } from "@/types/llm";

function toAgentDTO(doc: IAgent, llmConfigName?: string): AgentDTO {
  return {
    id: doc._id.toString(),
    userId: doc.userId.toString(),
    name: doc.name,
    role: doc.role,
    description: doc.description,
    systemPrompt: doc.systemPrompt,
    provider: doc.provider,
    modelName: doc.modelName,
    llmConfigId: doc.llmConfigId?.toString(),
    llmConfigName,
    temperature: doc.temperature,
    capabilities: doc.capabilities,
    tools: doc.tools ?? [],
    memoryIds: (doc.memoryIds ?? []).map((id) => id.toString()),
    skillIds: (doc.skillIds ?? []).map((id) => id.toString()),
    isActive: doc.isActive,
    runCount: doc.runCount,
    lastRunAt: doc.lastRunAt?.toISOString(),
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

function toConversationDTO(doc: IConversation, agentName?: string): ConversationDTO {
  return {
    id: doc._id.toString(),
    userId: doc.userId.toString(),
    agentId: doc.agentId.toString(),
    agentName,
    title: doc.title,
    provider: doc.provider,
    modelName: doc.modelName,
    messages: doc.messages.map((m) => ({
      id: m._id.toString(),
      role: m.role,
      content: m.content,
      provider: m.provider,
      model: m.model,
      tokensUsed: m.tokensUsed,
      latencyMs: m.latencyMs,
      executionId: m.executionId?.toString(),
      createdAt: m.createdAt.toISOString(),
    })),
    totalTokens: doc.totalTokens,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

function assertValidObjectId(id: string, label = "Resource"): Types.ObjectId {
  if (!Types.ObjectId.isValid(id)) {
    throw new AppError("INVALID_ID", `${label} ID is invalid.`, 400);
  }
  return new Types.ObjectId(id);
}

export async function listUserAgents(userId: string): Promise<AgentDTO[]> {
  if (!serverEnv.mongodbUri) {
    return listDemoAgents(userId);
  }
  await connectToDatabase();
  const userObjId = assertValidObjectId(userId, "User");
  const [agents, llms] = await Promise.all([
    AgentModel.find({ userId: userObjId }).sort({ updatedAt: -1 }),
    LLMConfigModel.find({ userId: userObjId }).select("name"),
  ]);
  const llmMap = new Map(llms.map((l) => [l._id.toString(), l.name]));
  return agents.map((a) =>
    toAgentDTO(a, a.llmConfigId ? llmMap.get(a.llmConfigId.toString()) : undefined)
  );
}

export async function getUserAgentById(
  userId: string,
  agentId: string
): Promise<AgentDTO> {
  if (!serverEnv.mongodbUri) {
    const agent = getDemoAgentById(userId, agentId);
    if (!agent) throw new AppError("NOT_FOUND", "Agent not found.", 404);
    return agent;
  }
  await connectToDatabase();
  const userObjId = assertValidObjectId(userId, "User");
  const agentObjId = assertValidObjectId(agentId, "Agent");

  const agent = await AgentModel.findOne({ _id: agentObjId, userId: userObjId });
  if (!agent) {
    throw new AppError("NOT_FOUND", "Agent not found.", 404);
  }
  let llmName: string | undefined;
  if (agent.llmConfigId) {
    const llm = await LLMConfigModel.findOne({
      _id: agent.llmConfigId,
      userId: userObjId,
    }).select("name");
    llmName = llm?.name;
  }
  return toAgentDTO(agent, llmName);
}

export async function createUserAgent(
  userId: string,
  input: CreateAgentInput
): Promise<AgentDTO> {
  if (!serverEnv.mongodbUri) {
    return createDemoAgent(userId, input);
  }
  await connectToDatabase();
  const userObjId = assertValidObjectId(userId, "User");

  let provider = input.provider;
  let modelName = input.modelName;
  let llmConfigId: Types.ObjectId | undefined;
  let llmName: string | undefined;

  if (input.llmConfigId) {
    const llm = await LLMConfigModel.findOne({
      _id: assertValidObjectId(input.llmConfigId, "LLM"),
      userId: userObjId,
    });
    if (!llm) {
      throw new AppError("NOT_FOUND", "Selected LLM configuration not found.", 404);
    }
    llmConfigId = llm._id;
    llmName = llm.name;
    provider = llm.provider;
    modelName = llm.modelName;
  }

  const created = await AgentModel.create({
    userId: userObjId,
    name: input.name,
    role: input.role ?? "AI Agent",
    description: input.description,
    systemPrompt: input.systemPrompt,
    provider,
    modelName,
    llmConfigId,
    temperature: input.temperature ?? 0.4,
    capabilities: input.capabilities?.length
      ? input.capabilities
      : ["general_assistant"],
    tools: input.tools ?? [],
    memoryIds: (input.memoryIds ?? []).map((id) =>
      assertValidObjectId(id, "Memory")
    ),
    skillIds: (input.skillIds ?? []).map((id) =>
      assertValidObjectId(id, "Skill")
    ),
    isActive: input.isActive ?? true,
  });

  return toAgentDTO(created, llmName);
}

export async function updateUserAgent(
  userId: string,
  agentId: string,
  input: UpdateAgentInput
): Promise<AgentDTO> {
  if (!serverEnv.mongodbUri) {
    const updated = updateDemoAgent(userId, agentId, input);
    if (!updated) throw new AppError("NOT_FOUND", "Agent not found.", 404);
    return updated;
  }
  await connectToDatabase();
  const userObjId = assertValidObjectId(userId, "User");
  const agentObjId = assertValidObjectId(agentId, "Agent");

  const patch: Record<string, unknown> = { ...input };
  let llmName: string | undefined;

  if (input.llmConfigId) {
    const llm = await LLMConfigModel.findOne({
      _id: assertValidObjectId(input.llmConfigId, "LLM"),
      userId: userObjId,
    });
    if (!llm) {
      throw new AppError("NOT_FOUND", "Selected LLM configuration not found.", 404);
    }
    patch.llmConfigId = llm._id;
    patch.provider = llm.provider;
    patch.modelName = llm.modelName;
    llmName = llm.name;
  }

  if (input.memoryIds) {
    patch.memoryIds = input.memoryIds.map((id) => assertValidObjectId(id, "Memory"));
  }
  if (input.skillIds) {
    patch.skillIds = input.skillIds.map((id) => assertValidObjectId(id, "Skill"));
  }

  const updated = await AgentModel.findOneAndUpdate(
    { _id: agentObjId, userId: userObjId },
    { $set: patch },
    { new: true, runValidators: true }
  );

  if (!updated) {
    throw new AppError("NOT_FOUND", "Agent not found.", 404);
  }

  return toAgentDTO(updated, llmName);
}

export async function duplicateUserAgent(
  userId: string,
  agentId: string
): Promise<AgentDTO> {
  const original = await getUserAgentById(userId, agentId);
  return createUserAgent(userId, {
    name: `${original.name} (Copy)`,
    role: original.role,
    description: original.description,
    systemPrompt: original.systemPrompt,
    provider: original.provider,
    modelName: original.modelName,
    llmConfigId: original.llmConfigId,
    temperature: original.temperature,
    capabilities: original.capabilities,
    tools: original.tools,
    memoryIds: original.memoryIds,
    skillIds: original.skillIds,
    isActive: original.isActive,
  });
}

export async function deleteUserAgent(userId: string, agentId: string): Promise<void> {
  if (!serverEnv.mongodbUri) {
    const deleted = deleteDemoAgent(userId, agentId);
    if (!deleted) throw new AppError("NOT_FOUND", "Agent not found.", 404);
    return;
  }
  await connectToDatabase();
  const userObjId = assertValidObjectId(userId, "User");
  const agentObjId = assertValidObjectId(agentId, "Agent");

  const deleted = await AgentModel.findOneAndDelete({
    _id: agentObjId,
    userId: userObjId,
  });

  if (!deleted) {
    throw new AppError("NOT_FOUND", "Agent not found.", 404);
  }

  await ConversationModel.deleteMany({ userId: userObjId, agentId: agentObjId });
}

export async function runUserAgent(params: {
  userId: string;
  agentId: string;
  prompt: string;
  conversationId?: string;
  overrideProvider?: LLMProviderId;
  overrideModel?: string;
}): Promise<{
  conversation: ConversationDTO;
  execution: ExecutionDTO;
  reply: string;
}> {
  const startedAt = Date.now();
  const steps: ExecutionStepDTO[] = [];
  const toolCalls: ExecutionToolCallDTO[] = [];
  const recordStep = (step: string, detail: string) => {
    steps.push({ step, detail, timestamp: new Date().toISOString() });
  };

  const agent = await getUserAgentById(params.userId, params.agentId);
  if (!agent.isActive) {
    throw new AppError("AGENT_INACTIVE", "This agent is currently inactive.", 400);
  }

  recordStep("Reading agent configuration", `Loaded "${agent.name}" (${agent.modelName}).`);

  // Fetch Memories, Skills, Gmail (+ Candidate Profile/Jobs), LLM Key, and Thread History in parallel
  const hasGmailTool = agent.tools.includes("gmail");

  const memoriesPromise: Promise<string[]> =
    agent.memoryIds.length > 0
      ? !serverEnv.mongodbUri
        ? Promise.resolve(
            listDemoMemories(params.userId)
              .filter((m) => agent.memoryIds.includes(m.id))
              .map((mem) => `### Memory: ${mem.title}\n${mem.content}`)
          )
        : MemoryModel.find({
            _id: { $in: agent.memoryIds.map((id) => new Types.ObjectId(id)) },
            userId: new Types.ObjectId(params.userId),
          }).then((docs) => docs.map((mem) => `### Memory: ${mem.title}\n${mem.content}`))
      : Promise.resolve([]);

  const skillsPromise: Promise<string[]> =
    agent.skillIds.length > 0
      ? !serverEnv.mongodbUri
        ? Promise.resolve(
            listDemoSkills(params.userId)
              .filter((s) => agent.skillIds.includes(s.id))
              .map((sk) => `### Skill: ${sk.name}\n${sk.instructionsMarkdown}`)
          )
        : SkillModel.find({
            _id: { $in: agent.skillIds.map((id) => new Types.ObjectId(id)) },
            userId: new Types.ObjectId(params.userId),
          }).then((docs) =>
            docs.map((sk) => `### Skill: ${sk.name}\n${sk.instructionsMarkdown}`)
          )
      : Promise.resolve([]);

  const gmailPromise = hasGmailTool
    ? (async (): Promise<string> => {
        const gmailStatus = await getGmailConnectionStatus(params.userId);
        if (!gmailStatus.connected || !serverEnv.mongodbUri || !serverEnv.googleClientId) {
          toolCalls.push({
            tool: "gmail_readonly_search",
            input: "q: -in:spam -in:trash -in:sent -in:drafts, maxResults: 10",
            outputSummary: "Gmail tool assigned, but Gmail OAuth is not connected.",
            status: "skipped",
          });
          recordStep(
            "Gmail tool skipped",
            "Gmail tool is assigned, but no connected Gmail account is active."
          );
          return "";
        }

        try {
          recordStep("Executing Gmail search", "Fetching recent messages from connected Gmail.");
          const [messages, profile, jobApps] = await Promise.all([
            fetchGmailInboxMessages(params.userId, 10),
            getCandidateProfile(params.userId).catch(() => null),
            listJobApplications(params.userId).catch(() => []),
          ]);

          const formattedEmails = messages
            .map((m, idx) => {
              const cleanBody = (m.bodyText || m.snippet || "")
                .replace(/\s+/g, " ")
                .trim()
                .slice(0, 700);
              return [
                `${idx + 1}. From: ${m.from}${m.replyTo ? ` | Reply-To: ${m.replyTo}` : ""}`,
                `Subject: ${m.subject} | Date: ${m.receivedAt.toISOString()}`,
                `Content: ${cleanBody}`,
              ].join("\n");
            })
            .join("\n\n");

          const sections = [`### Connected Gmail Context (${messages.length} recent emails)\n${formattedEmails}`];

          if (profile && isCandidateProfileReady(profile)) {
            sections.push(
              [
                "### Saved Candidate Profile",
                `Name: ${profile.fullName} | Email: ${profile.email} | Experience: ${profile.yearsOfExperience} yrs`,
                profile.targetRoles.length ? `Target Roles: ${profile.targetRoles.join(", ")}` : "",
                profile.skills.length ? `Skills: ${profile.skills.join(", ")}` : "",
                profile.linkedinUrl ? `LinkedIn: ${profile.linkedinUrl}` : "",
                profile.summary ? `Summary: ${profile.summary}` : "",
              ]
                .filter(Boolean)
                .join("\n")
            );
          }

          if (jobApps.length > 0) {
            const topJobs = jobApps
              .slice(0, 8)
              .map(
                (j) =>
                  `- ${j.jobTitle} at ${j.company} (${j.matchScore}% match, status: ${j.status}${
                    j.applicationUrl ? `, link: ${j.applicationUrl}` : j.recipientEmail ? `, email: ${j.recipientEmail}` : ""
                  })`
              )
              .join("\n");
            sections.push(`### Detected Job Openings in Job Auto-Apply\n${topJobs}`);
          }

          toolCalls.push({
            tool: "gmail_readonly_search",
            input: "q: -in:spam -in:trash -in:sent -in:drafts, maxResults: 10",
            outputSummary: `Retrieved ${messages.length} email message(s) from ${gmailStatus.googleEmail ?? "Gmail"}.`,
            status: "success",
          });
          return sections.join("\n\n");
        } catch (err) {
          const errMsg = err instanceof Error ? err.message : "Gmail retrieval failed.";
          const cached = await listCachedEmails(params.userId).catch(() => []);
          if (cached.length > 0) {
            const fallbackText = cached
              .slice(0, 10)
              .map(
                (m, idx) =>
                  `${idx + 1}. From: ${m.from} | Subject: ${m.subject}\nContent: ${(m.bodyText || m.snippet || "").replace(/\s+/g, " ").slice(0, 600)}`
              )
              .join("\n\n");
            toolCalls.push({
              tool: "gmail_readonly_search",
              input: "fallback: cached_inbox",
              outputSummary: `Live Gmail failed (${errMsg}); used ${cached.slice(0, 10).length} cached emails.`,
              status: "success",
            });
            recordStep("Gmail tool fallback", `Used ${cached.slice(0, 10).length} cached inbox emails.`);
            return `### Cached Gmail Context\n${fallbackText}`;
          }

          toolCalls.push({
            tool: "gmail_readonly_search",
            input: "maxResults: 10",
            outputSummary: errMsg,
            status: "failed",
          });
          recordStep("Gmail tool error", errMsg);
          return "";
        }
      })()
    : Promise.resolve("");

  const resolvedPromise = resolveLLMKeyForUser(params.userId, agent.llmConfigId);
  const historyPromise = params.conversationId
    ? getConversationById(params.userId, params.conversationId).catch(() => null)
    : Promise.resolve(null);

  const [memorySections, skillSections, gmailContextSection, resolved, conversationRecord] =
    await Promise.all([
      memoriesPromise,
      skillsPromise,
      gmailPromise,
      resolvedPromise,
      historyPromise,
    ]);

  if (memorySections.length > 0) {
    recordStep("Retrieving assigned memory", `Loaded ${memorySections.length} assigned memory record(s).`);
  }
  if (skillSections.length > 0) {
    recordStep("Loading assigned skills", `Applied ${skillSections.length} skill instruction set(s).`);
  }

  const provider = params.overrideProvider ?? resolved.provider ?? agent.provider;
  const modelName = params.overrideModel ?? resolved.modelName ?? agent.modelName;

  const composedSystemPrompt = [
    agent.systemPrompt,
    ...memorySections,
    ...skillSections,
    gmailContextSection,
  ]
    .filter((section) => section.trim().length > 0)
    .join("\n\n");

  const historyMessages =
    conversationRecord?.messages
      .slice(-16)
      .map((m) => ({ role: m.role, content: m.content })) ?? [];

  recordStep(
    "Generating final response",
    `Calling ${provider} (${modelName})…`
  );

  try {
    const completion = await LLMService.complete({
      provider,
      model: modelName,
      apiKey: resolved.apiKey,
      systemPrompt: composedSystemPrompt,
      messages: [...historyMessages, { role: "user", content: params.prompt }],
      temperature: agent.temperature,
    });

    const durationMs = Date.now() - startedAt;
    const tokensUsed = completion.usage?.totalTokens ?? 0;

    if (!serverEnv.mongodbUri) {
      const execution = saveDemoExecution(params.userId, {
        userId: params.userId,
        agentId: agent.id,
        agentName: agent.name,
        conversationId: params.conversationId,
        instruction: params.prompt,
        finalResponse: completion.content,
        status: "success",
        provider: completion.provider,
        modelName: completion.model,
        llmConfigName: resolved.configName ?? agent.llmConfigName,
        durationMs,
        tokensUsed,
        steps,
        toolCalls,
      });

      const conversation = appendDemoConversationTurn({
        userId: params.userId,
        agent,
        prompt: params.prompt,
        reply: completion.content,
        provider: completion.provider,
        modelName: completion.model,
        tokensUsed,
        latencyMs: durationMs,
        executionId: execution.id,
        conversationId: params.conversationId,
      });

      return { conversation, execution, reply: completion.content };
    }

    await connectToDatabase();
    const userObjId = assertValidObjectId(params.userId, "User");
    const agentObjId = assertValidObjectId(agent.id, "Agent");

    const executionDoc = await ExecutionModel.create({
      userId: userObjId,
      agentId: agentObjId,
      agentName: agent.name,
      instruction: params.prompt,
      finalResponse: completion.content,
      status: "success",
      provider: completion.provider,
      modelName: completion.model,
      llmConfigName: resolved.configName ?? agent.llmConfigName,
      durationMs,
      tokensUsed,
      steps,
      toolCalls,
    });

    let conversationDoc: IConversation | null = null;
    if (params.conversationId) {
      conversationDoc = await ConversationModel.findOne({
        _id: assertValidObjectId(params.conversationId, "Conversation"),
        userId: userObjId,
        agentId: agentObjId,
      });
    }

    if (!conversationDoc) {
      conversationDoc = await ConversationModel.create({
        userId: userObjId,
        agentId: agentObjId,
        title: params.prompt.slice(0, 80),
        provider: completion.provider,
        modelName: completion.model,
        messages: [
          { role: "user", content: params.prompt, createdAt: new Date() },
          {
            role: "assistant",
            content: completion.content,
            provider: completion.provider,
            model: completion.model,
            tokensUsed,
            latencyMs: durationMs,
            executionId: executionDoc._id,
            createdAt: new Date(),
          },
        ],
        totalTokens: tokensUsed,
      });
    } else {
      conversationDoc.messages.push(
        {
          _id: new Types.ObjectId(),
          role: "user",
          content: params.prompt,
          createdAt: new Date(),
        },
        {
          _id: new Types.ObjectId(),
          role: "assistant",
          content: completion.content,
          provider: completion.provider,
          model: completion.model,
          tokensUsed,
          latencyMs: durationMs,
          executionId: executionDoc._id,
          createdAt: new Date(),
        }
      );
      conversationDoc.totalTokens += tokensUsed;
      await conversationDoc.save();
    }

    executionDoc.conversationId = conversationDoc._id;
    await executionDoc.save();

    await AgentModel.updateOne(
      { _id: agentObjId, userId: userObjId },
      { $inc: { runCount: 1 }, $set: { lastRunAt: new Date() } }
    );

    return {
      conversation: toConversationDTO(conversationDoc, agent.name),
      execution: toExecutionDTO(executionDoc),
      reply: completion.content,
    };
  } catch (error) {
    const durationMs = Date.now() - startedAt;
    const errorMessage =
      error instanceof Error ? error.message : "Agent execution failed.";
    recordStep("Execution failed", errorMessage);

    if (!serverEnv.mongodbUri) {
      saveDemoExecution(params.userId, {
        userId: params.userId,
        agentId: agent.id,
        agentName: agent.name,
        conversationId: params.conversationId,
        instruction: params.prompt,
        finalResponse: "",
        status: "failed",
        provider,
        modelName,
        llmConfigName: resolved.configName ?? agent.llmConfigName,
        durationMs,
        tokensUsed: 0,
        steps,
        toolCalls,
        error: errorMessage,
      });
    } else {
      await connectToDatabase();
      await ExecutionModel.create({
        userId: assertValidObjectId(params.userId, "User"),
        agentId: assertValidObjectId(agent.id, "Agent"),
        agentName: agent.name,
        instruction: params.prompt,
        finalResponse: "",
        status: "failed",
        provider,
        modelName,
        llmConfigName: resolved.configName ?? agent.llmConfigName,
        durationMs,
        tokensUsed: 0,
        steps,
        toolCalls,
        error: errorMessage,
      });
    }

    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError("EXECUTION_FAILED", errorMessage, 502);
  }
}

export async function listAgentConversations(
  userId: string,
  agentId?: string
): Promise<ConversationDTO[]> {
  if (!serverEnv.mongodbUri) {
    return listDemoConversations(userId, agentId);
  }
  await connectToDatabase();
  const userObjId = assertValidObjectId(userId, "User");
  const filter: Record<string, unknown> = { userId: userObjId };
  if (agentId) {
    filter.agentId = assertValidObjectId(agentId, "Agent");
  }

  const conversations = await ConversationModel.find(filter)
    .sort({ updatedAt: -1 })
    .limit(30);

  return conversations.map((c) => toConversationDTO(c));
}

export async function getConversationById(
  userId: string,
  conversationId: string
): Promise<ConversationDTO> {
  if (!serverEnv.mongodbUri) {
    const conv = getDemoConversationById(userId, conversationId);
    if (!conv) throw new AppError("NOT_FOUND", "Conversation not found.", 404);
    return conv;
  }
  await connectToDatabase();
  const userObjId = assertValidObjectId(userId, "User");
  const convObjId = assertValidObjectId(conversationId, "Conversation");

  const conv = await ConversationModel.findOne({ _id: convObjId, userId: userObjId });
  if (!conv) {
    throw new AppError("NOT_FOUND", "Conversation not found.", 404);
  }
  return toConversationDTO(conv);
}

export async function deleteConversation(
  userId: string,
  conversationId: string
): Promise<void> {
  if (!serverEnv.mongodbUri) {
    const deleted = deleteDemoConversation(userId, conversationId);
    if (!deleted) throw new AppError("NOT_FOUND", "Conversation not found.", 404);
    return;
  }
  await connectToDatabase();
  const userObjId = assertValidObjectId(userId, "User");
  const convObjId = assertValidObjectId(conversationId, "Conversation");

  const deleted = await ConversationModel.findOneAndDelete({
    _id: convObjId,
    userId: userObjId,
  });
  if (!deleted) {
    throw new AppError("NOT_FOUND", "Conversation not found.", 404);
  }
}
