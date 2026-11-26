import "server-only";
import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import type {
  ExecutionStatus,
  ExecutionStepDTO,
  ExecutionToolCallDTO,
} from "@/types/agent";
import type { LLMProviderId } from "@/types/llm";

export interface IExecution extends Document {
  userId: Types.ObjectId;
  agentId: Types.ObjectId;
  agentName: string;
  conversationId?: Types.ObjectId;
  instruction: string;
  finalResponse: string;
  status: ExecutionStatus;
  provider: LLMProviderId;
  modelName: string;
  llmConfigName?: string;
  durationMs: number;
  tokensUsed: number;
  steps: ExecutionStepDTO[];
  toolCalls: ExecutionToolCallDTO[];
  error?: string;
  createdAt: Date;
  updatedAt: Date;
}

const ExecutionSchema = new Schema<IExecution>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    agentId: {
      type: Schema.Types.ObjectId,
      ref: "Agent",
      required: true,
      index: true,
    },
    agentName: {
      type: String,
      required: true,
    },
    conversationId: {
      type: Schema.Types.ObjectId,
      ref: "Conversation",
    },
    instruction: {
      type: String,
      required: true,
    },
    finalResponse: {
      type: String,
      default: "",
    },
    status: {
      type: String,
      enum: ["running", "success", "failed"],
      required: true,
      index: true,
    },
    provider: {
      type: String,
      enum: ["gemini", "openai"],
      required: true,
    },
    modelName: {
      type: String,
      required: true,
    },
    llmConfigName: {
      type: String,
    },
    durationMs: {
      type: Number,
      default: 0,
    },
    tokensUsed: {
      type: Number,
      default: 0,
    },
    steps: {
      type: [
        {
          step: String,
          detail: String,
          timestamp: String,
        },
      ],
      default: [],
    },
    toolCalls: {
      type: [
        {
          tool: String,
          input: String,
          outputSummary: String,
          status: String,
        },
      ],
      default: [],
    },
    error: {
      type: String,
    },
  },
  { timestamps: true }
);

ExecutionSchema.index({ userId: 1, createdAt: -1 });

export const ExecutionModel: Model<IExecution> =
  mongoose.models.Execution ??
  mongoose.model<IExecution>("Execution", ExecutionSchema);
