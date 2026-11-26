import "server-only";
import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import type { GmailStatus } from "@/types/gmail";

export interface IGmailConnection extends Document {
  userId: Types.ObjectId;
  googleEmail: string;
  encryptedAccessToken: string;
  encryptedRefreshToken?: string;
  tokenExpiry?: Date;
  scopes: string[];
  status: GmailStatus;
  lastSyncedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const GmailConnectionSchema = new Schema<IGmailConnection>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },
    googleEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    encryptedAccessToken: {
      type: String,
      required: true,
    },
    encryptedRefreshToken: {
      type: String,
    },
    tokenExpiry: {
      type: Date,
    },
    scopes: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: ["connected", "expired", "disconnected"],
      default: "connected",
    },
    lastSyncedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

export const GmailConnectionModel: Model<IGmailConnection> =
  mongoose.models.GmailConnection ??
  mongoose.model<IGmailConnection>("GmailConnection", GmailConnectionSchema);
