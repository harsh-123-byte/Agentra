import "server-only";
import { Types } from "mongoose";
import { serverEnv } from "@/lib/config/env";
import { connectToDatabase } from "@/lib/db/mongoose";
import { AgentModel } from "@/lib/db/models/Agent";
import { MemoryModel, type IMemory } from "@/lib/db/models/Memory";
import {
  createDemoMemory,
  deleteDemoMemory,
  listDemoAgents,
  listDemoMemories,
  updateDemoAgent,
  updateDemoMemory,
} from "@/lib/demo/store";
import { AppError } from "@/lib/http/responses";
import type {
  CreateMemoryInput,
  MemoryDTO,
  UpdateMemoryInput,
} from "@/types/agent";

function assertId(id: string, label: string): Types.ObjectId {
  if (!Types.ObjectId.isValid(id)) {
    throw new AppError("INVALID_ID", `${label} ID is invalid.`, 400);
  }
  return new Types.ObjectId(id);
}

function toMemoryDTO(
  doc: IMemory,
  agents: Array<{ _id: Types.ObjectId; name: string; memoryIds?: Types.ObjectId[] }>
): MemoryDTO {
  const idStr = doc._id.toString();
  return {
    id: idStr,
    userId: doc.userId.toString(),
    title: doc.title,
    description: doc.description,
    content: doc.content,
    assignedAgents: agents
      .filter((a) => a.memoryIds?.some((mId) => mId.toString() === idStr))
      .map((a) => ({ id: a._id.toString(), name: a.name })),
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export async function listUserMemories(userId: string): Promise<MemoryDTO[]> {
  if (!serverEnv.mongodbUri) {
    return listDemoMemories(userId);
  }
  await connectToDatabase();
  const userObjId = assertId(userId, "User");
  const [memories, agents] = await Promise.all([
    MemoryModel.find({ userId: userObjId }).sort({ updatedAt: -1 }),
    AgentModel.find({ userId: userObjId }).select("name memoryIds"),
  ]);
  return memories.map((m) => toMemoryDTO(m, agents));
}

export async function getUserMemoryById(
  userId: string,
  memoryId: string
): Promise<MemoryDTO> {
  if (!serverEnv.mongodbUri) {
    const item = listDemoMemories(userId).find((m) => m.id === memoryId);
    if (!item) throw new AppError("NOT_FOUND", "Memory not found.", 404);
    return item;
  }
  await connectToDatabase();
  const userObjId = assertId(userId, "User");
  const memObjId = assertId(memoryId, "Memory");
  const [memory, agents] = await Promise.all([
    MemoryModel.findOne({ _id: memObjId, userId: userObjId }),
    AgentModel.find({ userId: userObjId }).select("name memoryIds"),
  ]);
  if (!memory) throw new AppError("NOT_FOUND", "Memory not found.", 404);
  return toMemoryDTO(memory, agents);
}

export async function createUserMemory(
  userId: string,
  input: CreateMemoryInput
): Promise<MemoryDTO> {
  if (!serverEnv.mongodbUri) {
    return createDemoMemory(userId, input);
  }
  await connectToDatabase();
  const created = await MemoryModel.create({
    userId: assertId(userId, "User"),
    title: input.title,
    description: input.description ?? "",
    content: input.content,
  });
  return toMemoryDTO(created, []);
}

export async function updateUserMemory(
  userId: string,
  memoryId: string,
  input: UpdateMemoryInput
): Promise<MemoryDTO> {
  if (!serverEnv.mongodbUri) {
    const updated = updateDemoMemory(userId, memoryId, input);
    if (!updated) throw new AppError("NOT_FOUND", "Memory not found.", 404);
    return updated;
  }
  await connectToDatabase();
  const userObjId = assertId(userId, "User");
  const memObjId = assertId(memoryId, "Memory");
  const updated = await MemoryModel.findOneAndUpdate(
    { _id: memObjId, userId: userObjId },
    { $set: input },
    { new: true, runValidators: true }
  );
  if (!updated) throw new AppError("NOT_FOUND", "Memory not found.", 404);
  const agents = await AgentModel.find({ userId: userObjId }).select("name memoryIds");
  return toMemoryDTO(updated, agents);
}

export async function setMemoryAgentAssignments(
  userId: string,
  memoryId: string,
  agentIds: string[]
): Promise<MemoryDTO> {
  if (!serverEnv.mongodbUri) {
    const agents = listDemoAgents(userId);
    for (const agent of agents) {
      const shouldHave = agentIds.includes(agent.id);
      const hasNow = agent.memoryIds.includes(memoryId);
      if (shouldHave && !hasNow) {
        updateDemoAgent(userId, agent.id, {
          memoryIds: [...agent.memoryIds, memoryId],
        });
      } else if (!shouldHave && hasNow) {
        updateDemoAgent(userId, agent.id, {
          memoryIds: agent.memoryIds.filter((id) => id !== memoryId),
        });
      }
    }
    return getUserMemoryById(userId, memoryId);
  }

  await connectToDatabase();
  const userObjId = assertId(userId, "User");
  const memObjId = assertId(memoryId, "Memory");
  const validAgentObjIds = agentIds.map((id) => assertId(id, "Agent"));

  await Promise.all([
    AgentModel.updateMany(
      { userId: userObjId, _id: { $in: validAgentObjIds } },
      { $addToSet: { memoryIds: memObjId } }
    ),
    AgentModel.updateMany(
      { userId: userObjId, _id: { $nin: validAgentObjIds } },
      { $pull: { memoryIds: memObjId } }
    ),
  ]);

  return getUserMemoryById(userId, memoryId);
}

export async function deleteUserMemory(
  userId: string,
  memoryId: string
): Promise<void> {
  if (!serverEnv.mongodbUri) {
    const deleted = deleteDemoMemory(userId, memoryId);
    if (!deleted) throw new AppError("NOT_FOUND", "Memory not found.", 404);
    return;
  }
  await connectToDatabase();
  const userObjId = assertId(userId, "User");
  const memObjId = assertId(memoryId, "Memory");
  const deleted = await MemoryModel.findOneAndDelete({
    _id: memObjId,
    userId: userObjId,
  });
  if (!deleted) throw new AppError("NOT_FOUND", "Memory not found.", 404);
  await AgentModel.updateMany(
    { userId: userObjId },
    { $pull: { memoryIds: memObjId } }
  );
}
