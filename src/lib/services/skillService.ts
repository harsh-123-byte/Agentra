import "server-only";
import { Types } from "mongoose";
import { serverEnv } from "@/lib/config/env";
import { connectToDatabase } from "@/lib/db/mongoose";
import { AgentModel } from "@/lib/db/models/Agent";
import { SkillModel, type ISkill } from "@/lib/db/models/Skill";
import {
  createDemoSkill,
  deleteDemoSkill,
  listDemoAgents,
  listDemoSkills,
  updateDemoAgent,
  updateDemoSkill,
} from "@/lib/demo/store";
import { AppError } from "@/lib/http/responses";
import type {
  CreateSkillInput,
  SkillDTO,
  UpdateSkillInput,
} from "@/types/agent";

function assertId(id: string, label: string): Types.ObjectId {
  if (!Types.ObjectId.isValid(id)) {
    throw new AppError("INVALID_ID", `${label} ID is invalid.`, 400);
  }
  return new Types.ObjectId(id);
}

function toSkillDTO(
  doc: ISkill,
  agents: Array<{ _id: Types.ObjectId; name: string; skillIds?: Types.ObjectId[] }>
): SkillDTO {
  const idStr = doc._id.toString();
  return {
    id: idStr,
    userId: doc.userId.toString(),
    name: doc.name,
    description: doc.description,
    instructionsMarkdown: doc.instructionsMarkdown,
    assignedAgents: agents
      .filter((a) => a.skillIds?.some((sId) => sId.toString() === idStr))
      .map((a) => ({ id: a._id.toString(), name: a.name })),
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export async function listUserSkills(userId: string): Promise<SkillDTO[]> {
  if (!serverEnv.mongodbUri) {
    return listDemoSkills(userId);
  }
  await connectToDatabase();
  const userObjId = assertId(userId, "User");
  const [skills, agents] = await Promise.all([
    SkillModel.find({ userId: userObjId }).sort({ updatedAt: -1 }),
    AgentModel.find({ userId: userObjId }).select("name skillIds"),
  ]);
  return skills.map((s) => toSkillDTO(s, agents));
}

export async function getUserSkillById(
  userId: string,
  skillId: string
): Promise<SkillDTO> {
  if (!serverEnv.mongodbUri) {
    const item = listDemoSkills(userId).find((s) => s.id === skillId);
    if (!item) throw new AppError("NOT_FOUND", "Skill not found.", 404);
    return item;
  }
  await connectToDatabase();
  const userObjId = assertId(userId, "User");
  const skillObjId = assertId(skillId, "Skill");
  const [skill, agents] = await Promise.all([
    SkillModel.findOne({ _id: skillObjId, userId: userObjId }),
    AgentModel.find({ userId: userObjId }).select("name skillIds"),
  ]);
  if (!skill) throw new AppError("NOT_FOUND", "Skill not found.", 404);
  return toSkillDTO(skill, agents);
}

export async function createUserSkill(
  userId: string,
  input: CreateSkillInput
): Promise<SkillDTO> {
  if (!serverEnv.mongodbUri) {
    return createDemoSkill(userId, input);
  }
  await connectToDatabase();
  const created = await SkillModel.create({
    userId: assertId(userId, "User"),
    name: input.name,
    description: input.description,
    instructionsMarkdown: input.instructionsMarkdown,
  });
  return toSkillDTO(created, []);
}

export async function updateUserSkill(
  userId: string,
  skillId: string,
  input: UpdateSkillInput
): Promise<SkillDTO> {
  if (!serverEnv.mongodbUri) {
    const updated = updateDemoSkill(userId, skillId, input);
    if (!updated) throw new AppError("NOT_FOUND", "Skill not found.", 404);
    return updated;
  }
  await connectToDatabase();
  const userObjId = assertId(userId, "User");
  const skillObjId = assertId(skillId, "Skill");
  const updated = await SkillModel.findOneAndUpdate(
    { _id: skillObjId, userId: userObjId },
    { $set: input },
    { new: true, runValidators: true }
  );
  if (!updated) throw new AppError("NOT_FOUND", "Skill not found.", 404);
  const agents = await AgentModel.find({ userId: userObjId }).select("name skillIds");
  return toSkillDTO(updated, agents);
}

export async function setSkillAgentAssignments(
  userId: string,
  skillId: string,
  agentIds: string[]
): Promise<SkillDTO> {
  if (!serverEnv.mongodbUri) {
    const agents = listDemoAgents(userId);
    for (const agent of agents) {
      const shouldHave = agentIds.includes(agent.id);
      const hasNow = agent.skillIds.includes(skillId);
      if (shouldHave && !hasNow) {
        updateDemoAgent(userId, agent.id, {
          skillIds: [...agent.skillIds, skillId],
        });
      } else if (!shouldHave && hasNow) {
        updateDemoAgent(userId, agent.id, {
          skillIds: agent.skillIds.filter((id) => id !== skillId),
        });
      }
    }
    return getUserSkillById(userId, skillId);
  }

  await connectToDatabase();
  const userObjId = assertId(userId, "User");
  const skillObjId = assertId(skillId, "Skill");
  const validAgentObjIds = agentIds.map((id) => assertId(id, "Agent"));

  await Promise.all([
    AgentModel.updateMany(
      { userId: userObjId, _id: { $in: validAgentObjIds } },
      { $addToSet: { skillIds: skillObjId } }
    ),
    AgentModel.updateMany(
      { userId: userObjId, _id: { $nin: validAgentObjIds } },
      { $pull: { skillIds: skillObjId } }
    ),
  ]);

  return getUserSkillById(userId, skillId);
}

export async function deleteUserSkill(
  userId: string,
  skillId: string
): Promise<void> {
  if (!serverEnv.mongodbUri) {
    const deleted = deleteDemoSkill(userId, skillId);
    if (!deleted) throw new AppError("NOT_FOUND", "Skill not found.", 404);
    return;
  }
  await connectToDatabase();
  const userObjId = assertId(userId, "User");
  const skillObjId = assertId(skillId, "Skill");
  const deleted = await SkillModel.findOneAndDelete({
    _id: skillObjId,
    userId: userObjId,
  });
  if (!deleted) throw new AppError("NOT_FOUND", "Skill not found.", 404);
  await AgentModel.updateMany(
    { userId: userObjId },
    { $pull: { skillIds: skillObjId } }
  );
}
