import { z } from "zod";
import { requireApiUser } from "@/lib/auth/session";
import {
  getCandidateProfile,
  upsertCandidateProfile,
} from "@/lib/services/profileService";
import { apiOk, handleRouteError } from "@/lib/http/responses";

const ProfileSchema = z.object({
  fullName: z.string().trim().max(120).optional(),
  email: z.string().trim().max(160).optional(),
  phone: z.string().trim().max(40).optional(),
  location: z.string().trim().max(120).optional(),
  headline: z.string().trim().max(180).optional(),
  targetRoles: z.array(z.string().trim().max(80)).max(20).optional(),
  yearsOfExperience: z.number().min(0).max(60).optional(),
  skills: z.array(z.string().trim().max(60)).max(50).optional(),
  summary: z.string().trim().max(4000).optional(),
  resumeText: z.string().trim().max(15000).optional(),
  linkedinUrl: z.string().trim().max(300).optional(),
  githubUrl: z.string().trim().max(300).optional(),
  portfolioUrl: z.string().trim().max(300).optional(),
  preferredLlmConfigId: z.string().trim().optional(),
  autoScanOnSync: z.boolean().optional(),
  autoApplyEnabled: z.boolean().optional(),
  applicationMode: z.enum(["draft_and_approve", "auto_send_email"]).optional(),
  minMatchScore: z.number().int().min(0).max(100).optional(),
});

export async function GET() {
  try {
    const user = await requireApiUser();
    const profile = await getCandidateProfile(user.id);
    return apiOk({ profile });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PUT(request: Request) {
  try {
    const user = await requireApiUser();
    const body = await request.json();
    const input = ProfileSchema.parse(body);
    const profile = await upsertCandidateProfile(user.id, input);
    return apiOk({ profile });
  } catch (error) {
    return handleRouteError(error);
  }
}
