import { SignJWT, jwtVerify } from "jose";
import type { SessionPayload } from "@/types/auth";

export const SESSION_COOKIE_NAME = "agentra_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

function getJwtSecretBytes(): Uint8Array {
  const secret = process.env.AUTH_SECRET?.trim();
  if (secret && secret.length >= 16) {
    return new TextEncoder().encode(secret);
  }
  if (process.env.NODE_ENV === "production" && process.env.MONGODB_URI?.trim()) {
    throw new Error("AUTH_SECRET must be configured in production.");
  }
  return new TextEncoder().encode("agentra-dev-fallback-secret-change-in-env-12345");
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({
    email: payload.email,
    name: payload.name,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getJwtSecretBytes());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecretBytes());
    if (!payload.sub || typeof payload.email !== "string" || typeof payload.name !== "string") {
      return null;
    }
    return {
      sub: payload.sub,
      email: payload.email,
      name: payload.name,
      iat: payload.iat,
      exp: payload.exp,
    };
  } catch {
    return null;
  }
}

export interface OAuthStatePayload {
  mode: "login" | "connect_gmail";
  userId?: string;
  nonce: string;
}

export async function signOAuthState(payload: OAuthStatePayload): Promise<string> {
  return new SignJWT({
    mode: payload.mode,
    userId: payload.userId,
    nonce: payload.nonce,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("10m")
    .sign(getJwtSecretBytes());
}

export async function verifyOAuthState(token: string): Promise<OAuthStatePayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecretBytes());
    if (payload.mode !== "login" && payload.mode !== "connect_gmail") {
      return null;
    }
    if (typeof payload.nonce !== "string") {
      return null;
    }
    return {
      mode: payload.mode,
      userId: typeof payload.userId === "string" ? payload.userId : undefined,
      nonce: payload.nonce,
    };
  } catch {
    return null;
  }
}
