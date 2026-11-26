import { connection } from "next/server";
import { getIntegrationReadiness } from "@/lib/config/env";
import { connectToDatabase, isDatabaseConnected } from "@/lib/db/mongoose";
import { apiOk } from "@/lib/http/responses";
import { getProviderStatuses } from "@/lib/llm/registry";

export async function GET() {
  await connection();
  const readiness = getIntegrationReadiness();
  let mongodbConnected = false;
  let dbError: string | undefined;

  if (readiness.mongodbConfigured) {
    try {
      await connectToDatabase();
      mongodbConnected = isDatabaseConnected();
    } catch (error) {
      dbError = error instanceof Error ? error.message : "Database connection failed.";
    }
  }

  return apiOk({
    status: "ok",
    readiness: {
      ...readiness,
      mongodbConnected,
      ...(dbError ? { dbError } : {}),
    },
    providers: getProviderStatuses(),
  });
}
