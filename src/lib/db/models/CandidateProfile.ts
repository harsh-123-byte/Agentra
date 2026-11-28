import "server-only";
import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import type { JobApplicationMode } from "@/types/gmail";

export interface ICandidateProfile extends Document {
  userId: Types.ObjectId;
  fullName: string;
  email: string;
  phone: string;
  location: string;
  headline: string;
  targetRoles: string[];
  yearsOfExperience: number;
  skills: string[];
  summary: string;
  resumeText: string;
  linkedinUrl: string;
  githubUrl: string;
  portfolioUrl: string;
  preferredLlmConfigId?: Types.ObjectId;
  autoScanOnSync: boolean;
  autoApplyEnabled: boolean;
  applicationMode: JobApplicationMode;
  minMatchScore: number;
  createdAt: Date;
  updatedAt: Date;
}

const CandidateProfileSchema = new Schema<ICandidateProfile>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },
    fullName: { type: String, default: "", trim: true },
    email: { type: String, default: "", trim: true, lowercase: true },
    phone: { type: String, default: "", trim: true },
    location: { type: String, default: "", trim: true },
    headline: { type: String, default: "", trim: true },
    targetRoles: { type: [String], default: [] },
    yearsOfExperience: { type: Number, default: 0, min: 0, max: 60 },
    skills: { type: [String], default: [] },
    summary: { type: String, default: "" },
    resumeText: { type: String, default: "" },
    linkedinUrl: { type: String, default: "", trim: true },
    githubUrl: { type: String, default: "", trim: true },
    portfolioUrl: { type: String, default: "", trim: true },
    preferredLlmConfigId: { type: Schema.Types.ObjectId, ref: "LLMConfig" },
    autoScanOnSync: { type: Boolean, default: true },
    autoApplyEnabled: { type: Boolean, default: false },
    applicationMode: {
      type: String,
      enum: ["draft_and_approve", "auto_send_email"],
      default: "draft_and_approve",
    },
    minMatchScore: { type: Number, default: 65, min: 0, max: 100 },
  },
  { timestamps: true }
);

export const CandidateProfileModel: Model<ICandidateProfile> =
  mongoose.models.CandidateProfile ??
  mongoose.model<ICandidateProfile>("CandidateProfile", CandidateProfileSchema);
