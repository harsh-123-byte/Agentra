import "server-only";
import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import type { LLMConnectionStatus, LLMProviderId } from "@/types/llm";

export interface ILLMConfig extends Document {
  userId: Types.ObjectId;
  name: string;
  provider: LLMProviderId;
  modelName: string;
  encryptedApiKey: string;
  maskedKeyPreview: string;
  description: string;
  status: LLMConnectionStatus;
  lastTestedAt?: Date;
  lastError?: string;
  createdAt: Date;
  updatedAt: Date;
}

const LLMConfigSchema = new Schema<ILLMConfig>(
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
      maxlength: 100,
    },
    provider: {
      type: String,
      enum: ["gemini", "openai"],
      required: true,
    },
    modelName: {
      type: String,
      required: true,
      trim: true,
    },
    encryptedApiKey: {
      type: String,
      required: true,
    },
    maskedKeyPreview: {
      type: String,
      required: true,
    },
    description: {
      type: String,
      default: "",
      trim: true,
      maxlength: 400,
    },
    status: {
      type: String,
      enum: ["connected", "failed", "untested"],
      default: "untested",
    },
    lastTestedAt: {
      type: Date,
    },
    lastError: {
      type: String,
    },
  },
  { timestamps: true }
);

LLMConfigSchema.index({ userId: 1, createdAt: -1 });

export const LLMConfigModel: Model<ILLMConfig> =
  mongoose.models.LLMConfig ??
  mongoose.model<ILLMConfig>("LLMConfig", LLMConfigSchema);
