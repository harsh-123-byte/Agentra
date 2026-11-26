import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { serverEnv } from "@/lib/config/env";
import { connectToDatabase } from "@/lib/db/mongoose";
import { UserModel, type IUser } from "@/lib/db/models/User";
import { findDemoUserById } from "@/lib/demo/store";
import {
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
  signSessionToken,
  verifySessionToken,
} from "./jwt";
import type { PublicUser } from "@/types/auth";

export function toPublicUser(user: IUser): PublicUser {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    authProvider: user.authProvider,
    avatarUrl: user.avatarUrl,
    preferences: {
      defaultProvider: user.preferences?.defaultProvider ?? "gemini",
      defaultModel: user.preferences?.defaultModel ?? "gemini-3.8-flash",
      theme: user.preferences?.theme ?? "system",
    },
    createdAt: user.createdAt.toISOString(),
  };
}

export async function setSessionCookie(user: {
  id: string;
  email: string;
  name: string;
}): Promise<void> {
  const token = await signSessionToken({
    sub: user.id,
    email: user.email,
    name: user.name,
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure:
      process.env.NODE_ENV === "production" &&
      serverEnv.appUrl.startsWith("https://"),
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getSessionUser(): Promise<PublicUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return null;
  }

  const payload = await verifySessionToken(token);
  if (!payload) {
    return null;
  }

  if (!serverEnv.mongodbUri) {
    return findDemoUserById(payload.sub);
  }

  try {
    await connectToDatabase();
    const user = await UserModel.findById(payload.sub);
    if (!user) {
      return null;
    }
    return toPublicUser(user);
  } catch {
    return null;
  }
}

export async function requirePageUser(): Promise<PublicUser> {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}

export class UnauthorizedError extends Error {
  constructor(message = "Authentication required.") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

export async function requireApiUser(): Promise<PublicUser> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    throw new UnauthorizedError();
  }

  const payload = await verifySessionToken(token);
  if (!payload) {
    throw new UnauthorizedError("Session is invalid or expired.");
  }

  if (!serverEnv.mongodbUri) {
    const demoUser = findDemoUserById(payload.sub);
    if (!demoUser) {
      throw new UnauthorizedError("Demo session expired.");
    }
    return demoUser;
  }

  await connectToDatabase();
  const user = await UserModel.findById(payload.sub);
  if (!user) {
    throw new UnauthorizedError("Account no longer exists.");
  }

  return toPublicUser(user);
}
