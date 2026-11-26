import "server-only";
import mongoose, { Schema, type Document, type Model } from "mongoose";
import type { ThemePreference } from "@/types/auth";
import type { LLMProviderId } from "@/types/llm";

export interface IUser extends Document {
  name: string;
  email: string;
  passwordHash?: string;
  authProvider: "credentials" | "google";
  googleId?: string;
  avatarUrl?: string;
  preferences: {
    defaultProvider: LLMProviderId;
    defaultModel: string;
    theme: ThemePreference;
  };
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: {
      type: String,
      required: false,
      select: false,
    },
    authProvider: {
      type: String,
      enum: ["credentials", "google"],
      default: "credentials",
    },
    googleId: {
      type: String,
      sparse: true,
      index: true,
    },
    avatarUrl: {
      type: String,
    },
    preferences: {
      defaultProvider: {
        type: String,
        enum: ["gemini", "openai"],
        default: "gemini",
      },
      defaultModel: {
        type: String,
        default: "gemini-3.8-flash",
      },
      theme: {
        type: String,
        enum: ["system", "light", "dark"],
        default: "system",
      },
    },
  },
  {
    timestamps: true,
  }
);

export const UserModel: Model<IUser> =
  mongoose.models.User ?? mongoose.model<IUser>("User", UserSchema);
