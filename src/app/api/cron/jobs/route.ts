import { NextResponse, type NextRequest } from "next/server";
import { serverEnv } from "@/lib/config/env";
import { connectToDatabase } from "@/lib/db/mongoose";
import { CandidateProfileModel } from "@/lib/db/models/CandidateProfile";
import { GmailConnectionModel } from "@/lib/db/models/GmailConnection";
import { syncUserGmailInbox } from "@/lib/services/inboxService";
import { processUserEmailsForJobOpenings } from "@/lib/services/jobAgentService";

function isAuthorizedCron(request: NextRequest): boolean {
  const secret = serverEnv.cronSecret;
  if (!secret) {
    return process.env.NODE_ENV !== "production";
  }
  const authHeader = request.headers.get("authorization");
  return authHeader === `Bearer ${secret}`;
}

export async function GET(request: NextRequest) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json(
      { ok: false, error: { code: "UNAUTHORIZED", message: "Invalid cron secret." } },
      { status: 401 }
    );
  }

  if (!serverEnv.mongodbUri) {
    return NextResponse.json({
      ok: true,
      data: { processedUsers: 0, message: "Skipped cron: MONGODB_URI not configured." },
    });
  }

  await connectToDatabase();

  const [connections, activeProfiles] = await Promise.all([
    GmailConnectionModel.find({ status: "connected" }).select("userId"),
    CandidateProfileModel.find({
      $or: [{ autoScanOnSync: true }, { autoApplyEnabled: true }],
    }).select("userId"),
  ]);

  const eligibleUserIds = new Set(activeProfiles.map((p) => p.userId.toString()));
  const targetUsers = connections
    .map((c) => c.userId.toString())
    .filter((uid) => eligibleUserIds.has(uid));

  const results: Array<{ userId: string; status: string; detectedJobs?: number }> = [];

  for (const userId of targetUsers) {
    try {
      await syncUserGmailInbox(userId, 10, { skipJobScan: true });
      const summary = await processUserEmailsForJobOpenings(userId, {
        onlyUnscanned: true,
        maxEmails: 5,
      });
      results.push({
        userId,
        status: "ok",
        detectedJobs: summary.detectedJobsCount,
      });
    } catch (err) {
      results.push({
        userId,
        status: err instanceof Error ? err.message : "failed",
      });
    }
  }

  return NextResponse.json({
    ok: true,
    data: {
      processedUsers: results.length,
      results,
    },
  });
}
