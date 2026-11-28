import "server-only";
import { randomUUID } from "node:crypto";
import type { PublicUser } from "@/types/auth";
import type {
  AgentDTO,
  ConversationDTO,
  CreateAgentInput,
  CreateMemoryInput,
  CreateSkillInput,
  CreateTaskInput,
  ExecutionDTO,
  MemoryDTO,
  SkillDTO,
  TaskDTO,
  UpdateAgentInput,
  UpdateMemoryInput,
  UpdateSkillInput,
  UpdateTaskInput,
} from "@/types/agent";
import type {
  CreateLLMConfigInput,
  LLMConfigDTO,
  LLMConnectionStatus,
  UpdateLLMConfigInput,
} from "@/types/llm";
import type {
  CandidateProfileDTO,
  GmailConnectionDTO,
  GmailMessageDTO,
  JobApplicationDTO,
} from "@/types/gmail";

interface DemoUserRecord extends PublicUser {
  passwordHash?: string;
}

interface StoredLLMConfig extends LLMConfigDTO {
  encryptedApiKey: string;
}

interface DemoStoreState {
  users: Map<string, DemoUserRecord>;
  agents: Map<string, AgentDTO[]>;
  llms: Map<string, StoredLLMConfig[]>;
  memories: Map<string, Array<Omit<MemoryDTO, "assignedAgents">>>;
  skills: Map<string, Array<Omit<SkillDTO, "assignedAgents">>>;
  executions: Map<string, ExecutionDTO[]>;
  conversations: Map<string, ConversationDTO[]>;
  tasks: Map<string, TaskDTO[]>;
  emails: Map<string, GmailMessageDTO[]>;
  gmailConnections: Map<string, GmailConnectionDTO>;
  candidateProfiles: Map<string, CandidateProfileDTO>;
  jobApplications: Map<string, JobApplicationDTO[]>;
}

declare global {
  var __agentraDemoStore: DemoStoreState | undefined;
}

function getStore(): DemoStoreState {
  if (!globalThis.__agentraDemoStore) {
    globalThis.__agentraDemoStore = {
      users: new Map(),
      agents: new Map(),
      llms: new Map(),
      memories: new Map(),
      skills: new Map(),
      executions: new Map(),
      conversations: new Map(),
      tasks: new Map(),
      emails: new Map(),
      gmailConnections: new Map(),
      candidateProfiles: new Map(),
      jobApplications: new Map(),
    };
  }
  return globalThis.__agentraDemoStore;
}

export const DEMO_USER_ID = "demo-user-0001";
export const DEMO_USER_EMAIL = "demo@agentra.local";

function nowIso(): string {
  return new Date().toISOString();
}

function toPublicDemoUser(record: DemoUserRecord): PublicUser {
  return {
    id: record.id,
    name: record.name,
    email: record.email,
    authProvider: record.authProvider,
    avatarUrl: record.avatarUrl,
    preferences: record.preferences,
    createdAt: record.createdAt,
  };
}

export function ensureDemoUser(): PublicUser {
  const store = getStore();
  let user = store.users.get(DEMO_USER_EMAIL);
  if (!user) {
    user = {
      id: DEMO_USER_ID,
      name: "Workspace Operator",
      email: DEMO_USER_EMAIL,
      authProvider: "credentials",
      preferences: {
        defaultProvider: "gemini",
        defaultModel: "gemini-3.8-flash",
        theme: "dark",
      },
      createdAt: nowIso(),
    };
    store.users.set(DEMO_USER_EMAIL, user);
  }
  return toPublicDemoUser(user);
}

export function findDemoUserById(userId: string): PublicUser | null {
  const store = getStore();
  if (userId === DEMO_USER_ID) {
    return ensureDemoUser();
  }
  for (const user of store.users.values()) {
    if (user.id === userId) {
      return toPublicDemoUser(user);
    }
  }
  return null;
}

export function registerDemoUser(params: {
  name: string;
  email: string;
  passwordHash: string;
}): PublicUser | null {
  const store = getStore();
  const normalized = params.email.toLowerCase();
  if (store.users.has(normalized)) return null;
  const user: DemoUserRecord = {
    id: `local-user-${randomUUID().slice(0, 8)}`,
    name: params.name,
    email: normalized,
    passwordHash: params.passwordHash,
    authProvider: "credentials",
    preferences: {
      defaultProvider: "gemini",
      defaultModel: "gemini-3.8-flash",
      theme: "dark",
    },
    createdAt: nowIso(),
  };
  store.users.set(normalized, user);
  return toPublicDemoUser(user);
}

export function findDemoUserWithHashByEmail(email: string): DemoUserRecord | null {
  return getStore().users.get(email.toLowerCase()) ?? null;
}

export function updateDemoUserSettings(
  userId: string,
  updates: { name?: string; preferences?: Partial<PublicUser["preferences"]> }
): PublicUser | null {
  const store = getStore();
  for (const [email, record] of store.users.entries()) {
    if (record.id === userId) {
      const updated: DemoUserRecord = {
        ...record,
        ...(updates.name ? { name: updates.name } : {}),
        preferences: { ...record.preferences, ...(updates.preferences ?? {}) },
      };
      store.users.set(email, updated);
      return toPublicDemoUser(updated);
    }
  }
  return null;
}

// LLMs
export function listDemoLLMs(userId: string): LLMConfigDTO[] {
  const list = getStore().llms.get(userId) ?? [];
  return list.map(({ encryptedApiKey: _omit, ...dto }) => {
    void _omit;
    return dto;
  });
}

export function getDemoLLMByIdWithSecret(
  userId: string,
  id: string
): StoredLLMConfig | null {
  return (getStore().llms.get(userId) ?? []).find((l) => l.id === id) ?? null;
}

export function createDemoLLM(
  userId: string,
  input: CreateLLMConfigInput & {
    encryptedApiKey: string;
    maskedKeyPreview: string;
  }
): LLMConfigDTO {
  const store = getStore();
  const list = store.llms.get(userId) ?? [];
  const ts = nowIso();
  const item: StoredLLMConfig = {
    id: `llm-${randomUUID().slice(0, 8)}`,
    userId,
    name: input.name,
    provider: input.provider,
    modelName: input.modelName,
    encryptedApiKey: input.encryptedApiKey,
    maskedKeyPreview: input.maskedKeyPreview,
    description: input.description ?? "",
    status: "untested",
    createdAt: ts,
    updatedAt: ts,
  };
  store.llms.set(userId, [item, ...list]);
  const { encryptedApiKey: _omit, ...dto } = item;
  void _omit;
  return dto;
}

export function updateDemoLLM(
  userId: string,
  id: string,
  input: UpdateLLMConfigInput & {
    encryptedApiKey?: string;
    maskedKeyPreview?: string;
    status?: LLMConnectionStatus;
    lastTestedAt?: string;
    lastError?: string;
  }
): LLMConfigDTO | null {
  const store = getStore();
  const list = store.llms.get(userId) ?? [];
  const idx = list.findIndex((item) => item.id === id);
  if (idx === -1) return null;
  const updatedItem: StoredLLMConfig = {
    ...list[idx],
    ...input,
    updatedAt: nowIso(),
  };
  const next = list.map((item, i) => (i === idx ? updatedItem : item));
  store.llms.set(userId, next);
  const { encryptedApiKey: _omit, ...dto } = updatedItem;
  void _omit;
  return dto;
}

export function deleteDemoLLM(userId: string, id: string): boolean {
  const store = getStore();
  const list = store.llms.get(userId) ?? [];
  const next = list.filter((l) => l.id !== id);
  if (next.length === list.length) return false;
  store.llms.set(userId, next);
  return true;
}

// Memories
export function listDemoMemories(userId: string): MemoryDTO[] {
  const store = getStore();
  const list = store.memories.get(userId) ?? [];
  const agents = store.agents.get(userId) ?? [];
  return list.map((mem) => ({
    ...mem,
    assignedAgents: agents
      .filter((a) => a.memoryIds.includes(mem.id))
      .map((a) => ({ id: a.id, name: a.name })),
  }));
}

export function createDemoMemory(userId: string, input: CreateMemoryInput): MemoryDTO {
  const store = getStore();
  const list = store.memories.get(userId) ?? [];
  const ts = nowIso();
  const item = {
    id: `mem-${randomUUID().slice(0, 8)}`,
    userId,
    title: input.title,
    description: input.description ?? "",
    content: input.content,
    createdAt: ts,
    updatedAt: ts,
  };
  store.memories.set(userId, [item, ...list]);
  return { ...item, assignedAgents: [] };
}

export function updateDemoMemory(
  userId: string,
  id: string,
  input: UpdateMemoryInput
): MemoryDTO | null {
  const store = getStore();
  const list = store.memories.get(userId) ?? [];
  let found = false;
  const next = list.map((m) => {
    if (m.id !== id) return m;
    found = true;
    return { ...m, ...input, updatedAt: nowIso() };
  });
  if (!found) return null;
  store.memories.set(userId, next);
  return listDemoMemories(userId).find((m) => m.id === id) ?? null;
}

export function deleteDemoMemory(userId: string, id: string): boolean {
  const store = getStore();
  const list = store.memories.get(userId) ?? [];
  const next = list.filter((m) => m.id !== id);
  if (next.length === list.length) return false;
  store.memories.set(userId, next);
  const agents = (store.agents.get(userId) ?? []).map((a) => ({
    ...a,
    memoryIds: a.memoryIds.filter((mid) => mid !== id),
  }));
  store.agents.set(userId, agents);
  return true;
}

// Skills
export function listDemoSkills(userId: string): SkillDTO[] {
  const store = getStore();
  const list = store.skills.get(userId) ?? [];
  const agents = store.agents.get(userId) ?? [];
  return list.map((skill) => ({
    ...skill,
    assignedAgents: agents
      .filter((a) => a.skillIds.includes(skill.id))
      .map((a) => ({ id: a.id, name: a.name })),
  }));
}

export function createDemoSkill(userId: string, input: CreateSkillInput): SkillDTO {
  const store = getStore();
  const list = store.skills.get(userId) ?? [];
  const ts = nowIso();
  const item = {
    id: `skill-${randomUUID().slice(0, 8)}`,
    userId,
    name: input.name,
    description: input.description,
    instructionsMarkdown: input.instructionsMarkdown,
    createdAt: ts,
    updatedAt: ts,
  };
  store.skills.set(userId, [item, ...list]);
  return { ...item, assignedAgents: [] };
}

export function updateDemoSkill(
  userId: string,
  id: string,
  input: UpdateSkillInput
): SkillDTO | null {
  const store = getStore();
  const list = store.skills.get(userId) ?? [];
  let found = false;
  const next = list.map((s) => {
    if (s.id !== id) return s;
    found = true;
    return { ...s, ...input, updatedAt: nowIso() };
  });
  if (!found) return null;
  store.skills.set(userId, next);
  return listDemoSkills(userId).find((s) => s.id === id) ?? null;
}

export function deleteDemoSkill(userId: string, id: string): boolean {
  const store = getStore();
  const list = store.skills.get(userId) ?? [];
  const next = list.filter((s) => s.id !== id);
  if (next.length === list.length) return false;
  store.skills.set(userId, next);
  const agents = (store.agents.get(userId) ?? []).map((a) => ({
    ...a,
    skillIds: a.skillIds.filter((sid) => sid !== id),
  }));
  store.agents.set(userId, agents);
  return true;
}

// Agents
export function listDemoAgents(userId: string): AgentDTO[] {
  const store = getStore();
  const llms = store.llms.get(userId) ?? [];
  return (store.agents.get(userId) ?? []).map((a) => ({
    ...a,
    llmConfigName: a.llmConfigId
      ? llms.find((l) => l.id === a.llmConfigId)?.name
      : a.llmConfigName,
  }));
}

export function getDemoAgentById(userId: string, agentId: string): AgentDTO | null {
  return listDemoAgents(userId).find((a) => a.id === agentId) ?? null;
}

export function createDemoAgent(userId: string, input: CreateAgentInput): AgentDTO {
  const store = getStore();
  const list = store.agents.get(userId) ?? [];
  const ts = nowIso();
  const llms = store.llms.get(userId) ?? [];
  const llm = input.llmConfigId
    ? llms.find((l) => l.id === input.llmConfigId)
    : undefined;
  const created: AgentDTO = {
    id: `agent-${randomUUID().slice(0, 8)}`,
    userId,
    name: input.name,
    role: input.role ?? "AI Agent",
    description: input.description,
    systemPrompt: input.systemPrompt,
    provider: llm?.provider ?? input.provider,
    modelName: llm?.modelName ?? input.modelName,
    llmConfigId: input.llmConfigId,
    llmConfigName: llm?.name,
    temperature: input.temperature ?? 0.4,
    capabilities: input.capabilities?.length
      ? input.capabilities
      : ["general_assistant"],
    tools: input.tools ?? [],
    memoryIds: input.memoryIds ?? [],
    skillIds: input.skillIds ?? [],
    isActive: input.isActive ?? true,
    runCount: 0,
    createdAt: ts,
    updatedAt: ts,
  };
  store.agents.set(userId, [created, ...list]);
  return created;
}

export function updateDemoAgent(
  userId: string,
  agentId: string,
  input: UpdateAgentInput
): AgentDTO | null {
  const store = getStore();
  const list = store.agents.get(userId) ?? [];
  const llms = store.llms.get(userId) ?? [];
  let updated: AgentDTO | null = null;
  const next = list.map((agent) => {
    if (agent.id !== agentId) return agent;
    const llm = input.llmConfigId
      ? llms.find((l) => l.id === input.llmConfigId)
      : undefined;
    updated = {
      ...agent,
      ...input,
      ...(llm
        ? {
            provider: llm.provider,
            modelName: llm.modelName,
            llmConfigName: llm.name,
          }
        : {}),
      updatedAt: nowIso(),
    };
    return updated;
  });
  store.agents.set(userId, next);
  return updated;
}

export function deleteDemoAgent(userId: string, agentId: string): boolean {
  const store = getStore();
  const list = store.agents.get(userId) ?? [];
  const next = list.filter((a) => a.id !== agentId);
  if (next.length === list.length) return false;
  store.agents.set(userId, next);
  store.conversations.set(
    userId,
    (store.conversations.get(userId) ?? []).filter((c) => c.agentId !== agentId)
  );
  return true;
}

// Executions & Conversations
export function listDemoExecutions(userId: string): ExecutionDTO[] {
  return getStore().executions.get(userId) ?? [];
}

export function saveDemoExecution(
  userId: string,
  execution: Omit<ExecutionDTO, "id" | "createdAt">
): ExecutionDTO {
  const store = getStore();
  const list = store.executions.get(userId) ?? [];
  const created: ExecutionDTO = {
    ...execution,
    id: `exec-${randomUUID().slice(0, 8)}`,
    createdAt: nowIso(),
  };
  store.executions.set(userId, [created, ...list]);
  return created;
}

export function listDemoConversations(
  userId: string,
  agentId?: string
): ConversationDTO[] {
  const convs = getStore().conversations.get(userId) ?? [];
  return agentId ? convs.filter((c) => c.agentId === agentId) : convs;
}

export function getDemoConversationById(
  userId: string,
  conversationId: string
): ConversationDTO | null {
  return (
    listDemoConversations(userId).find((c) => c.id === conversationId) ?? null
  );
}

export function appendDemoConversationTurn(params: {
  userId: string;
  agent: AgentDTO;
  prompt: string;
  reply: string;
  provider: AgentDTO["provider"];
  modelName: string;
  tokensUsed: number;
  latencyMs: number;
  executionId: string;
  conversationId?: string;
}): ConversationDTO {
  const store = getStore();
  const convs = store.conversations.get(params.userId) ?? [];
  const ts = nowIso();
  let target = params.conversationId
    ? convs.find(
        (c) => c.id === params.conversationId && c.agentId === params.agent.id
      )
    : undefined;

  const userMsg = {
    id: `msg-${randomUUID().slice(0, 8)}`,
    role: "user" as const,
    content: params.prompt,
    createdAt: ts,
  };
  const assistantMsg = {
    id: `msg-${randomUUID().slice(0, 8)}`,
    role: "assistant" as const,
    content: params.reply,
    provider: params.provider,
    model: params.modelName,
    tokensUsed: params.tokensUsed,
    latencyMs: params.latencyMs,
    executionId: params.executionId,
    createdAt: ts,
  };

  if (!target) {
    target = {
      id: `conv-${randomUUID().slice(0, 8)}`,
      userId: params.userId,
      agentId: params.agent.id,
      agentName: params.agent.name,
      title: params.prompt.slice(0, 80),
      provider: params.provider,
      modelName: params.modelName,
      messages: [userMsg, assistantMsg],
      totalTokens: params.tokensUsed,
      createdAt: ts,
      updatedAt: ts,
    };
    store.conversations.set(params.userId, [target, ...convs]);
  } else {
    target = {
      ...target,
      messages: [...target.messages, userMsg, assistantMsg],
      totalTokens: target.totalTokens + params.tokensUsed,
      updatedAt: ts,
    };
    store.conversations.set(
      params.userId,
      convs.map((c) => (c.id === target!.id ? target! : c))
    );
  }

  store.agents.set(
    params.userId,
    (store.agents.get(params.userId) ?? []).map((a) =>
      a.id === params.agent.id
        ? { ...a, runCount: a.runCount + 1, lastRunAt: ts }
        : a
    )
  );
  return target;
}

export function deleteDemoConversation(
  userId: string,
  conversationId: string
): boolean {
  const store = getStore();
  const list = store.conversations.get(userId) ?? [];
  const next = list.filter((c) => c.id !== conversationId);
  if (next.length === list.length) return false;
  store.conversations.set(userId, next);
  return true;
}

// Tasks & Gmail
export function listDemoTasks(userId: string): TaskDTO[] {
  return getStore().tasks.get(userId) ?? [];
}

export function createDemoTask(userId: string, input: CreateTaskInput): TaskDTO {
  const store = getStore();
  const list = listDemoTasks(userId);
  const ts = nowIso();
  const task: TaskDTO = {
    id: `task-${randomUUID().slice(0, 8)}`,
    userId,
    agentId: input.agentId,
    sourceEmailId: input.sourceEmailId,
    title: input.title,
    description: input.description ?? "",
    status: input.status ?? "todo",
    priority: input.priority ?? "medium",
    dueDate: input.dueDate,
    createdAt: ts,
    updatedAt: ts,
  };
  store.tasks.set(userId, [task, ...list]);
  return task;
}

export function updateDemoTask(
  userId: string,
  taskId: string,
  input: UpdateTaskInput
): TaskDTO | null {
  const store = getStore();
  const list = listDemoTasks(userId);
  let updated: TaskDTO | null = null;
  const next = list.map((t) => {
    if (t.id !== taskId) return t;
    updated = { ...t, ...input, updatedAt: nowIso() };
    return updated;
  });
  store.tasks.set(userId, next);
  return updated;
}

export function deleteDemoTask(userId: string, taskId: string): boolean {
  const store = getStore();
  const list = listDemoTasks(userId);
  const next = list.filter((t) => t.id !== taskId);
  if (next.length === list.length) return false;
  store.tasks.set(userId, next);
  return true;
}

export function getDemoGmailStatus(userId: string): GmailConnectionDTO {
  return (
    getStore().gmailConnections.get(userId) ?? {
      connected: false,
      status: "disconnected",
      scopes: [],
    }
  );
}

export function setDemoGmailStatus(
  userId: string,
  status: GmailConnectionDTO
): void {
  getStore().gmailConnections.set(userId, status);
}

export function listDemoEmails(userId: string): GmailMessageDTO[] {
  return getStore().emails.get(userId) ?? [];
}

export function saveDemoEmails(userId: string, emails: GmailMessageDTO[]): void {
  getStore().emails.set(userId, emails);
}

export function getDemoCandidateProfile(
  userId: string
): CandidateProfileDTO | null {
  return getStore().candidateProfiles.get(userId) ?? null;
}

export function saveDemoCandidateProfile(
  userId: string,
  profile: CandidateProfileDTO
): CandidateProfileDTO {
  getStore().candidateProfiles.set(userId, profile);
  return profile;
}

export function listDemoJobApplications(userId: string): JobApplicationDTO[] {
  return getStore().jobApplications.get(userId) ?? [];
}

export function upsertDemoJobApplication(
  userId: string,
  item: JobApplicationDTO
): JobApplicationDTO {
  const store = getStore();
  const list = store.jobApplications.get(userId) ?? [];
  const exists = list.some(
    (entry) =>
      entry.id === item.id || entry.gmailMessageId === item.gmailMessageId
  );
  const next = exists
    ? list.map((entry) =>
        entry.id === item.id || entry.gmailMessageId === item.gmailMessageId
          ? item
          : entry
      )
    : [item, ...list];
  store.jobApplications.set(userId, next);
  return item;
}
