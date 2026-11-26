import "server-only";
import { Types } from "mongoose";
import { serverEnv } from "@/lib/config/env";
import { connectToDatabase } from "@/lib/db/mongoose";
import { ExecutionModel, type IExecution } from "@/lib/db/models/Execution";
import { listDemoExecutions } from "@/lib/demo/store";
import { AppError } from "@/lib/http/responses";
import type { ExecutionDTO } from "@/types/agent";

function assertId(id: string, label: string): Types.ObjectId {
  if (!Types.ObjectId.isValid(id)) {
    throw new AppError("INVALID_ID", `${label} ID is invalid.`, 400);
  }
  return new Types.ObjectId(id);
}

export function toExecutionDTO(doc: IExecution): ExecutionDTO {
  return {
    id: doc._id.toString(),
    userId: doc.userId.toString(),
    agentId: doc.agentId.toString(),
    agentName: doc.agentName,
    conversationId: doc.conversationId?.toString(),
    instruction: doc.instruction,
    finalResponse: doc.finalResponse,
    status: doc.status,
    provider: doc.provider,
    modelName: doc.modelName,
    llmConfigName: doc.llmConfigName,
    durationMs: doc.durationMs,
    tokensUsed: doc.tokensUsed,
    steps: doc.steps ?? [],
    toolCalls: doc.toolCalls ?? [],
    error: doc.error,
    createdAt: doc.createdAt.toISOString(),
  };
}

export async function listUserExecutions(
  userId: string,
  filters?: { agentId?: string; status?: string }
): Promise<ExecutionDTO[]> {
  if (!serverEnv.mongodbUri) {
    let list = listDemoExecutions(userId);
    if (filters?.agentId) {
      list = list.filter((e) => e.agentId === filters.agentId);
    }
    if (filters?.status && filters.status !== "all") {
      list = list.filter((e) => e.status === filters.status);
    }
    return list;
  }

  await connectToDatabase();
  const query: Record<string, unknown> = { userId: assertId(userId, "User") };
  if (filters?.agentId) {
    query.agentId = assertId(filters.agentId, "Agent");
  }
  if (filters?.status && filters.status !== "all") {
    query.status = filters.status;
  }

  const docs = await ExecutionModel.find(query).sort({ createdAt: -1 }).limit(100);
  return docs.map(toExecutionDTO);
}

export async function getUserExecutionById(
  userId: string,
  executionId: string
): Promise<ExecutionDTO> {
  if (!serverEnv.mongodbUri) {
    const found = listDemoExecutions(userId).find((e) => e.id === executionId);
    if (!found) throw new AppError("NOT_FOUND", "Execution not found.", 404);
    return found;
  }

  await connectToDatabase();
  const doc = await ExecutionModel.findOne({
    _id: assertId(executionId, "Execution"),
    userId: assertId(userId, "User"),
  });
  if (!doc) throw new AppError("NOT_FOUND", "Execution not found.", 404);
  return toExecutionDTO(doc);
}
