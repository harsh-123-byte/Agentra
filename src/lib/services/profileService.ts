import "server-only";
import { Types } from "mongoose";
import { serverEnv } from "@/lib/config/env";
import { connectToDatabase } from "@/lib/db/mongoose";
import {
  CandidateProfileModel,
  type ICandidateProfile,
} from "@/lib/db/models/CandidateProfile";
import { UserModel } from "@/lib/db/models/User";
import {
  findDemoUserById,
  getDemoCandidateProfile,
  saveDemoCandidateProfile,
} from "@/lib/demo/store";
import { AppError } from "@/lib/http/responses";
import type {
  CandidateProfileDTO,
  UpsertCandidateProfileInput,
} from "@/types/gmail";

function defaultCandidateProfile(
  userId: string,
  fallbackName = "",
  fallbackEmail = ""
): CandidateProfileDTO {
  return {
    userId,
    fullName: fallbackName,
    email: fallbackEmail,
    phone: "",
    location: "",
    headline: "",
    targetRoles: [],
    yearsOfExperience: 0,
    skills: [],
    summary: "",
    resumeText: "",
    linkedinUrl: "",
    githubUrl: "",
    portfolioUrl: "",
    preferredLlmConfigId: undefined,
    autoScanOnSync: true,
    autoApplyEnabled: false,
    applicationMode: "draft_and_approve",
    minMatchScore: 65,
    updatedAt: new Date().toISOString(),
  };
}

function toProfileDTO(doc: ICandidateProfile): CandidateProfileDTO {
  return {
    userId: doc.userId.toString(),
    fullName: doc.fullName,
    email: doc.email,
    phone: doc.phone,
    location: doc.location,
    headline: doc.headline,
    targetRoles: doc.targetRoles ?? [],
    yearsOfExperience: doc.yearsOfExperience ?? 0,
    skills: doc.skills ?? [],
    summary: doc.summary,
    resumeText: doc.resumeText,
    linkedinUrl: doc.linkedinUrl,
    githubUrl: doc.githubUrl,
    portfolioUrl: doc.portfolioUrl,
    preferredLlmConfigId: doc.preferredLlmConfigId?.toString(),
    autoScanOnSync: doc.autoScanOnSync,
    autoApplyEnabled: doc.autoApplyEnabled,
    applicationMode: doc.applicationMode,
    minMatchScore: doc.minMatchScore,
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export function isCandidateProfileReady(profile: CandidateProfileDTO): boolean {
  const hasName = profile.fullName.trim().length > 0;
  const hasDetails =
    profile.resumeText.trim().length > 0 ||
    profile.summary.trim().length > 0 ||
    profile.skills.length > 0;
  return hasName && hasDetails;
}

export async function getCandidateProfile(
  userId: string
): Promise<CandidateProfileDTO> {
  if (!serverEnv.mongodbUri) {
    const existing = getDemoCandidateProfile(userId);
    if (existing) return existing;
    const demoUser = findDemoUserById(userId);
    return defaultCandidateProfile(userId, demoUser?.name ?? "", demoUser?.email ?? "");
  }

  await connectToDatabase();
  if (!Types.ObjectId.isValid(userId)) {
    throw new AppError("INVALID_ID", "User ID is invalid.", 400);
  }
  const userObjId = new Types.ObjectId(userId);
  const existing = await CandidateProfileModel.findOne({ userId: userObjId });
  if (existing) {
    return toProfileDTO(existing);
  }

  const user = await UserModel.findById(userObjId).select("name email");
  return defaultCandidateProfile(userId, user?.name ?? "", user?.email ?? "");
}

export async function upsertCandidateProfile(
  userId: string,
  input: UpsertCandidateProfileInput
): Promise<CandidateProfileDTO> {
  const current = await getCandidateProfile(userId);

  const normalizedRoles =
    input.targetRoles !== undefined
      ? input.targetRoles.map((r) => r.trim()).filter(Boolean)
      : current.targetRoles;
  const normalizedSkills =
    input.skills !== undefined
      ? input.skills.map((s) => s.trim()).filter(Boolean)
      : current.skills;

  if (!serverEnv.mongodbUri) {
    const next: CandidateProfileDTO = {
      ...current,
      ...input,
      targetRoles: normalizedRoles,
      skills: normalizedSkills,
      updatedAt: new Date().toISOString(),
    };
    return saveDemoCandidateProfile(userId, next);
  }

  await connectToDatabase();
  if (!Types.ObjectId.isValid(userId)) {
    throw new AppError("INVALID_ID", "User ID is invalid.", 400);
  }
  const userObjId = new Types.ObjectId(userId);

  let preferredLlmObjId: Types.ObjectId | null = null;
  if (input.preferredLlmConfigId && Types.ObjectId.isValid(input.preferredLlmConfigId)) {
    preferredLlmObjId = new Types.ObjectId(input.preferredLlmConfigId);
  }

  const updateFields: Record<string, unknown> = {
    fullName: input.fullName ?? current.fullName,
    email: (input.email ?? current.email).toLowerCase(),
    phone: input.phone ?? current.phone,
    location: input.location ?? current.location,
    headline: input.headline ?? current.headline,
    targetRoles: normalizedRoles,
    yearsOfExperience: input.yearsOfExperience ?? current.yearsOfExperience,
    skills: normalizedSkills,
    summary: input.summary ?? current.summary,
    resumeText: input.resumeText ?? current.resumeText,
    linkedinUrl: input.linkedinUrl ?? current.linkedinUrl,
    githubUrl: input.githubUrl ?? current.githubUrl,
    portfolioUrl: input.portfolioUrl ?? current.portfolioUrl,
    autoScanOnSync: input.autoScanOnSync ?? current.autoScanOnSync,
    autoApplyEnabled: input.autoApplyEnabled ?? current.autoApplyEnabled,
    applicationMode: input.applicationMode ?? current.applicationMode,
    minMatchScore: input.minMatchScore ?? current.minMatchScore,
  };

  if (input.preferredLlmConfigId !== undefined) {
    updateFields.preferredLlmConfigId = preferredLlmObjId;
  }

  const doc = await CandidateProfileModel.findOneAndUpdate(
    { userId: userObjId },
    { $set: updateFields },
    { upsert: true, new: true, runValidators: true }
  );

  return toProfileDTO(doc);
}
