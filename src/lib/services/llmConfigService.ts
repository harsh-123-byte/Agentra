import "server-only";
import { Types } from "mongoose";
import { serverEnv } from "@/lib/config/env";
import { decryptSecret, encryptSecret } from "@/lib/crypto/encryption";
import { connectToDatabase } from "@/lib/db/mongoose";
import { LLMConfigModel, type ILLMConfig } from "@/lib/db/models/LLMConfig";
import {
  createDemoLLM,
  deleteDemoLLM,
  getDemoLLMByIdWithSecret,
  listDemoLLMs,
  updateDemoLLM,
} from "@/lib/demo/store";
import { LLMService } from "@/lib/llm/service";
import { AppError } from "@/lib/http/responses";
import type {
  CreateLLMConfigInput,
  LLMConfigDTO,
  LLMProviderId,
  LLMTestResult,
  UpdateLLMConfigInput,
} from "@/types/llm";

function maskApiKey(key: string): string {
  const trimmed = key.trim();
  if (trimmed.length <= 8) return "••••••••";
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}

function toLLMConfigDTO(doc: ILLMConfig): LLMConfigDTO {
  return {
    id: doc._id.toString(),
    userId: doc.userId.toString(),
    name: doc.name,
    provider: doc.provider,
    modelName: doc.modelName,
    maskedKeyPreview: doc.maskedKeyPreview,
    description: doc.description,
    status: doc.status,
    lastTestedAt: doc.lastTestedAt?.toISOString(),
    lastError: doc.lastError,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

function assertId(id: string, label: string): Types.ObjectId {
  if (!Types.ObjectId.isValid(id)) {
    throw new AppError("INVALID_ID", `${label} ID is invalid.`, 400);
  }
  return new Types.ObjectId(id);
}

export async function listUserLLMs(userId: string): Promise<LLMConfigDTO[]> {
  if (!serverEnv.mongodbUri) {
    return listDemoLLMs(userId);
  }
  await connectToDatabase();
  const docs = await LLMConfigModel.find({
    userId: assertId(userId, "User"),
  }).sort({ createdAt: -1 });
  return docs.map(toLLMConfigDTO);
}

export async function createUserLLM(
  userId: string,
  input: CreateLLMConfigInput
): Promise<LLMConfigDTO> {
  const encryptedApiKey = encryptSecret(input.apiKey.trim());
  const maskedKeyPreview = maskApiKey(input.apiKey);

  if (!serverEnv.mongodbUri) {
    return createDemoLLM(userId, {
      ...input,
      encryptedApiKey,
      maskedKeyPreview,
    });
  }

  await connectToDatabase();
  const created = await LLMConfigModel.create({
    userId: assertId(userId, "User"),
    name: input.name,
    provider: input.provider,
    modelName: input.modelName,
    encryptedApiKey,
    maskedKeyPreview,
    description: input.description ?? "",
    status: "untested",
  });
  return toLLMConfigDTO(created);
}

export async function updateUserLLM(
  userId: string,
  llmId: string,
  input: UpdateLLMConfigInput
): Promise<LLMConfigDTO> {
  const encryptedUpdate =
    input.apiKey && input.apiKey.trim().length > 0
      ? {
          encryptedApiKey: encryptSecret(input.apiKey.trim()),
          maskedKeyPreview: maskApiKey(input.apiKey),
          status: "untested" as const,
        }
      : {};

  if (!serverEnv.mongodbUri) {
    const updated = updateDemoLLM(userId, llmId, {
      ...input,
      ...encryptedUpdate,
    });
    if (!updated) throw new AppError("NOT_FOUND", "LLM configuration not found.", 404);
    return updated;
  }

  await connectToDatabase();
  const updatePayload: Record<string, unknown> = {
    ...(input.name !== undefined ? { name: input.name } : {}),
    ...(input.provider !== undefined ? { provider: input.provider } : {}),
    ...(input.modelName !== undefined ? { modelName: input.modelName } : {}),
    ...(input.description !== undefined ? { description: input.description } : {}),
    ...encryptedUpdate,
  };

  const updated = await LLMConfigModel.findOneAndUpdate(
    { _id: assertId(llmId, "LLM"), userId: assertId(userId, "User") },
    { $set: updatePayload },
    { new: true, runValidators: true }
  );

  if (!updated) {
    throw new AppError("NOT_FOUND", "LLM configuration not found.", 404);
  }
  return toLLMConfigDTO(updated);
}

export async function deleteUserLLM(userId: string, llmId: string): Promise<void> {
  if (!serverEnv.mongodbUri) {
    const deleted = deleteDemoLLM(userId, llmId);
    if (!deleted) throw new AppError("NOT_FOUND", "LLM configuration not found.", 404);
    return;
  }
  await connectToDatabase();
  const deleted = await LLMConfigModel.findOneAndDelete({
    _id: assertId(llmId, "LLM"),
    userId: assertId(userId, "User"),
  });
  if (!deleted) {
    throw new AppError("NOT_FOUND", "LLM configuration not found.", 404);
  }
}

export async function resolveLLMKeyForUser(
  userId: string,
  llmConfigId?: string
): Promise<{
  apiKey?: string;
  provider?: LLMProviderId;
  modelName?: string;
  configName?: string;
}> {
  if (!llmConfigId) return {};

  if (!serverEnv.mongodbUri) {
    const demoItem = getDemoLLMByIdWithSecret(userId, llmConfigId);
    if (!demoItem) return {};
    return {
      apiKey: decryptSecret(demoItem.encryptedApiKey),
      provider: demoItem.provider,
      modelName: demoItem.modelName,
      configName: demoItem.name,
    };
  }

  await connectToDatabase();
  if (!Types.ObjectId.isValid(llmConfigId)) return {};
  const doc = await LLMConfigModel.findOne({
    _id: new Types.ObjectId(llmConfigId),
    userId: assertId(userId, "User"),
  });
  if (!doc) return {};

  return {
    apiKey: decryptSecret(doc.encryptedApiKey),
    provider: doc.provider,
    modelName: doc.modelName,
    configName: doc.name,
  };
}

export async function testSavedUserLLM(
  userId: string,
  llmId: string
): Promise<{ llm: LLMConfigDTO; result: LLMTestResult }> {
  if (!serverEnv.mongodbUri) {
    const demoItem = getDemoLLMByIdWithSecret(userId, llmId);
    if (!demoItem) {
      throw new AppError("NOT_FOUND", "LLM configuration not found.", 404);
    }
    const apiKey = decryptSecret(demoItem.encryptedApiKey);
    const result = await LLMService.testConnection({
      provider: demoItem.provider,
      modelName: demoItem.modelName,
      apiKey,
    });
    const updated = updateDemoLLM(userId, llmId, {
      status: result.connected ? "connected" : "failed",
      lastTestedAt: new Date().toISOString(),
      lastError: result.connected ? "" : result.message,
    });
    return { llm: updated!, result };
  }

  await connectToDatabase();
  const doc = await LLMConfigModel.findOne({
    _id: assertId(llmId, "LLM"),
    userId: assertId(userId, "User"),
  });
  if (!doc) {
    throw new AppError("NOT_FOUND", "LLM configuration not found.", 404);
  }

  const apiKey = decryptSecret(doc.encryptedApiKey);
  const result = await LLMService.testConnection({
    provider: doc.provider,
    modelName: doc.modelName,
    apiKey,
  });

  doc.status = result.connected ? "connected" : "failed";
  doc.lastTestedAt = new Date();
  doc.lastError = result.connected ? undefined : result.message;
  await doc.save();

  return { llm: toLLMConfigDTO(doc), result };
}
