import type { LLMProviderId } from "./llm";

export type ThemePreference = "system" | "light" | "dark";

export interface UserPreferences {
  defaultProvider: LLMProviderId;
  defaultModel: string;
  theme: ThemePreference;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  authProvider: "credentials" | "google";
  avatarUrl?: string;
  preferences: UserPreferences;
  createdAt: string;
}

export interface SessionPayload {
  sub: string;
  email: string;
  name: string;
  iat?: number;
  exp?: number;
}
