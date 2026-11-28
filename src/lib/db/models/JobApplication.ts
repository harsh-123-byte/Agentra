import "server-only";
import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import type {
  JobApplicationChannel,
  JobApplicationStatus,
} from "@/types/gmail";

export interface IJobApplication extends Document {
  userId: Types.ObjectId;
  emailCacheId?: Types.ObjectId;
  gmailMessageId: string;
  threadId: string;
  from: string;
  emailSubject: string;
  receivedAt: Date;
  jobTitle: string;
  company: string;
  location: string;
  matchScore: number;
  matchReason: string;
  applicationChannel: JobApplicationChannel;
  recipientEmail?: string;
  applicationUrl?: string;
  tailoredSubject: string;
  tailoredCoverLetter: string;
  screeningNotes?: string;
  status: JobApplicationStatus;
  gmailSentMessageId?: string;
  gmailDraftId?: string;
  appliedAt?: Date;
  errorMessage?: string;
  createdAt: Date;
  updatedAt: Date;
}

const JobApplicationSchema = new Schema<IJobApplication>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    emailCacheId: { type: Schema.Types.ObjectId, ref: "EmailCache" },
    gmailMessageId: { type: String, required: true },
    threadId: { type: String, required: true },
    from: { type: String, default: "" },
    emailSubject: { type: String, default: "" },
    receivedAt: { type: Date, required: true },
    jobTitle: { type: String, required: true },
    company: { type: String, default: "Unknown Company" },
    location: { type: String, default: "Remote / Unspecified" },
    matchScore: { type: Number, default: 0, min: 0, max: 100 },
    matchReason: { type: String, default: "" },
    applicationChannel: {
      type: String,
      enum: ["email_reply", "external_portal", "none"],
      default: "none",
    },
    recipientEmail: { type: String, trim: true },
    applicationUrl: { type: String, trim: true },
    tailoredSubject: { type: String, default: "" },
    tailoredCoverLetter: { type: String, default: "" },
    screeningNotes: { type: String, default: "" },
    status: {
      type: String,
      enum: [
        "pending_approval",
        "draft_created",
        "applied_email",
        "portal_action_required",
        "applied_manual",
        "skipped",
        "failed",
      ],
      default: "pending_approval",
    },
    gmailSentMessageId: { type: String },
    gmailDraftId: { type: String },
    appliedAt: { type: Date },
    errorMessage: { type: String },
  },
  { timestamps: true }
);

JobApplicationSchema.index({ userId: 1, gmailMessageId: 1 }, { unique: true });
JobApplicationSchema.index({ userId: 1, createdAt: -1 });

export const JobApplicationModel: Model<IJobApplication> =
  mongoose.models.JobApplication ??
  mongoose.model<IJobApplication>("JobApplication", JobApplicationSchema);
