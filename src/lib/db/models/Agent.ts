import "server-only";
import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import type { AgentCapability } from "@/types/agent";
import type { LLMProviderId } from "@/types/llm";

export interface IAgent extends Document {
  userId: Types.ObjectId;
  name: string;
  role: string;
  description: string;
  systemPrompt: string;
  provider: LLMProviderId;
  modelName: string;
  llmConfigId?: Types.ObjectId;
  temperature: number;
  capabilities: AgentCapability[];
  tools: string[];
  memoryIds: Types.ObjectId[];
  skillIds: Types.ObjectId[];
  isActive: boolean;
  runCount: number;
  lastRunAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const AgentSchema = new Schema<IAgent>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    role: {
      type: String,
      default: "AI Agent",
      trim: true,
      maxlength: 120,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    systemPrompt: {
      type: String,
      required: true,
      maxlength: 8000,
    },
    provider: {
      type: String,
      enum: ["gemini", "openai"],
      default: "gemini",
      required: true,
    },
    modelName: {
      type: String,
      required: true,
      trim: true,
    },
    llmConfigId: {
      type: Schema.Types.ObjectId,
      ref: "LLMConfig",
    },
    temperature: {
      type: Number,
      default: 0.4,
      min: 0,
      max: 2,
    },
    capabilities: {
      type: [String],
      default: ["general_assistant"],
    },
    tools: {
      type: [String],
      default: [],
    },
    memoryIds: {
      type: [Schema.Types.ObjectId],
      ref: "Memory",
      default: [],
    },
    skillIds: {
      type: [Schema.Types.ObjectId],
      ref: "Skill",
      default: [],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    runCount: {
      type: Number,
      default: 0,
    },
    lastRunAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

AgentSchema.index({ userId: 1, createdAt: -1 });

export const AgentModel: Model<IAgent> =
  mongoose.models.Agent ?? mongoose.model<IAgent>("Agent", AgentSchema);
