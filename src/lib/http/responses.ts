import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { ZodError } from "zod";
import { UnauthorizedError } from "@/lib/auth/session";
import { DatabaseConfigurationError } from "@/lib/db/mongoose";

export function apiOk<T>(data: T, status = 200): NextResponse {
  return NextResponse.json({ ok: true, data }, { status });
}

export function apiError(
  code: string,
  message: string,
  status = 400,
  details?: unknown
): NextResponse {
  return NextResponse.json(
    {
      ok: false,
      error: {
        code,
        message,
        ...(details !== undefined ? { details } : {}),
      },
    },
    { status }
  );
}

export class AppError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status = 400) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = status;
  }
}

export function handleRouteError(error: unknown): NextResponse {
  unstable_rethrow(error);

  if (error instanceof UnauthorizedError) {
    return apiError("UNAUTHORIZED", error.message, 401);
  }

  if (error instanceof AppError) {
    return apiError(error.code, error.message, error.status);
  }

  if (error instanceof DatabaseConfigurationError) {
    return apiError(
      "DATABASE_NOT_CONFIGURED",
      "MongoDB Atlas is not configured. Set MONGODB_URI in your environment.",
      503
    );
  }

  if (error instanceof ZodError) {
    return apiError("VALIDATION_ERROR", "Invalid request payload.", 400, error.flatten());
  }

  const message =
    error instanceof Error ? error.message : "An unexpected server error occurred.";
  console.error("[Agentra API Error]", error);
  return apiError("INTERNAL_ERROR", message, 500);
}
