import "server-only";
import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import type { LLMProviderId } from "@/types/llm";

export interface IConversationMessage {
  _id: Types.ObjectId;
  role: "user" | "assistant";
  content: string;
  provider?: LLMProviderId;
  model?: string;
  tokensUsed?: number;
  latencyMs?: number;
  executionId?: Types.ObjectId;
  createdAt: Date;
}

export interface IConversation extends Document {
  userId: Types.ObjectId;
  agentId: Types.ObjectId;
  title: string;
  provider: LLMProviderId;
  modelName: string;
  messages: IConversationMessage[];
  totalTokens: number;
  createdAt: Date;
  updatedAt: Date;
}

const ConversationMessageSchema = new Schema<IConversationMessage>(
  {
    role: {
      type: String,
      enum: ["user", "assistant"],
      required: true,
    },
    content: {
      type: String,
      required: true,
    },
    provider: {
      type: String,
      enum: ["gemini", "openai"],
    },
    model: {
      type: String,
    },
    tokensUsed: {
      type: Number,
    },
    latencyMs: {
      type: Number,
    },
    executionId: {
      type: Schema.Types.ObjectId,
      ref: "Execution",
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const ConversationSchema = new Schema<IConversation>(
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
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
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
    messages: {
      type: [ConversationMessageSchema],
      default: [],
    },
    totalTokens: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

ConversationSchema.index({ userId: 1, updatedAt: -1 });

export const ConversationModel: Model<IConversation> =
  mongoose.models.Conversation ??
  mongoose.model<IConversation>("Conversation", ConversationSchema);
