import "server-only";
import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import type { EmailCategory } from "@/types/gmail";

export interface IEmailCache extends Document {
  userId: Types.ObjectId;
  gmailMessageId: string;
  threadId: string;
  from: string;
  replyTo?: string;
  to: string;
  subject: string;
  snippet: string;
  bodyText: string;
  receivedAt: Date;
  labels: string[];
  isUnread: boolean;
  aiSummary?: string;
  aiCategory?: EmailCategory;
  aiPriority?: "low" | "medium" | "high";
  suggestedReply?: string;
  analyzedByAgentId?: Types.ObjectId;
  jobScanCompleted?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const EmailCacheSchema = new Schema<IEmailCache>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    gmailMessageId: {
      type: String,
      required: true,
    },
    threadId: {
      type: String,
      required: true,
    },
    from: {
      type: String,
      default: "",
    },
    replyTo: {
      type: String,
      default: "",
    },
    to: {
      type: String,
      default: "",
    },
    subject: {
      type: String,
      default: "(No Subject)",
    },
    snippet: {
      type: String,
      default: "",
    },
    bodyText: {
      type: String,
      default: "",
    },
    receivedAt: {
      type: Date,
      required: true,
    },
    labels: {
      type: [String],
      default: [],
    },
    isUnread: {
      type: Boolean,
      default: false,
    },
    aiSummary: {
      type: String,
    },
    aiCategory: {
      type: String,
      enum: ["urgent", "action_required", "fyi", "newsletter", "other"],
    },
    aiPriority: {
      type: String,
      enum: ["low", "medium", "high"],
    },
    suggestedReply: {
      type: String,
    },
    analyzedByAgentId: {
      type: Schema.Types.ObjectId,
      ref: "Agent",
    },
    jobScanCompleted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

EmailCacheSchema.index({ userId: 1, gmailMessageId: 1 }, { unique: true });
EmailCacheSchema.index({ userId: 1, receivedAt: -1 });

export const EmailCacheModel: Model<IEmailCache> =
  mongoose.models.EmailCache ??
  mongoose.model<IEmailCache>("EmailCache", EmailCacheSchema);
