import "server-only";
import { Types } from "mongoose";
import { serverEnv } from "@/lib/config/env";
import { connectToDatabase } from "@/lib/db/mongoose";
import { TaskModel, type ITask } from "@/lib/db/models/Task";
import {
  createDemoTask,
  deleteDemoTask,
  listDemoTasks,
  updateDemoTask,
} from "@/lib/demo/store";
import { AppError } from "@/lib/http/responses";
import type { CreateTaskInput, TaskDTO, UpdateTaskInput } from "@/types/agent";

function toTaskDTO(doc: ITask): TaskDTO {
  return {
    id: doc._id.toString(),
    userId: doc.userId.toString(),
    agentId: doc.agentId?.toString(),
    sourceEmailId: doc.sourceEmailId,
    title: doc.title,
    description: doc.description,
    status: doc.status,
    priority: doc.priority,
    dueDate: doc.dueDate?.toISOString(),
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

function assertObjectId(id: string, label: string): Types.ObjectId {
  if (!Types.ObjectId.isValid(id)) {
    throw new AppError("INVALID_ID", `${label} ID is invalid.`, 400);
  }
  return new Types.ObjectId(id);
}

export async function listUserTasks(userId: string): Promise<TaskDTO[]> {
  if (!serverEnv.mongodbUri) {
    return listDemoTasks(userId);
  }
  await connectToDatabase();
  const userObjId = assertObjectId(userId, "User");
  const tasks = await TaskModel.find({ userId: userObjId }).sort({ createdAt: -1 });
  return tasks.map(toTaskDTO);
}

export async function createUserTask(
  userId: string,
  input: CreateTaskInput
): Promise<TaskDTO> {
  if (!serverEnv.mongodbUri) {
    return createDemoTask(userId, input);
  }
  await connectToDatabase();
  const userObjId = assertObjectId(userId, "User");

  const task = await TaskModel.create({
    userId: userObjId,
    title: input.title,
    description: input.description ?? "",
    status: input.status ?? "todo",
    priority: input.priority ?? "medium",
    dueDate: input.dueDate ? new Date(input.dueDate) : undefined,
    agentId: input.agentId ? assertObjectId(input.agentId, "Agent") : undefined,
    sourceEmailId: input.sourceEmailId,
  });

  return toTaskDTO(task);
}

export async function updateUserTask(
  userId: string,
  taskId: string,
  input: UpdateTaskInput
): Promise<TaskDTO> {
  if (!serverEnv.mongodbUri) {
    const updated = updateDemoTask(userId, taskId, input);
    if (!updated) throw new AppError("NOT_FOUND", "Task not found.", 404);
    return updated;
  }
  await connectToDatabase();
  const userObjId = assertObjectId(userId, "User");
  const taskObjId = assertObjectId(taskId, "Task");

  const updatePayload: Record<string, unknown> = { ...input };
  if (input.dueDate !== undefined) {
    updatePayload.dueDate = input.dueDate ? new Date(input.dueDate) : null;
  }

  const updated = await TaskModel.findOneAndUpdate(
    { _id: taskObjId, userId: userObjId },
    { $set: updatePayload },
    { new: true, runValidators: true }
  );

  if (!updated) {
    throw new AppError("NOT_FOUND", "Task not found.", 404);
  }

  return toTaskDTO(updated);
}

export async function deleteUserTask(userId: string, taskId: string): Promise<void> {
  if (!serverEnv.mongodbUri) {
    const deleted = deleteDemoTask(userId, taskId);
    if (!deleted) throw new AppError("NOT_FOUND", "Task not found.", 404);
    return;
  }
  await connectToDatabase();
  const userObjId = assertObjectId(userId, "User");
  const taskObjId = assertObjectId(taskId, "Task");

  const deleted = await TaskModel.findOneAndDelete({
    _id: taskObjId,
    userId: userObjId,
  });

  if (!deleted) {
    throw new AppError("NOT_FOUND", "Task not found.", 404);
  }
}
