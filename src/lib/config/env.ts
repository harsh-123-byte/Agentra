import "server-only";

function readEnv(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value && value.length > 0 ? value : undefined;
}

export const serverEnv = {
  get mongodbUri(): string | undefined {
    return readEnv("MONGODB_URI");
  },
  get authSecret(): string {
    const secret = readEnv("AUTH_SECRET");
    if (secret && secret.length >= 16) {
      return secret;
    }
    if (process.env.NODE_ENV === "production" && readEnv("MONGODB_URI")) {
      throw new Error("AUTH_SECRET must be set (at least 16 characters) in production.");
    }
    return "agentra-dev-fallback-secret-change-in-env-12345";
  },
  get appUrl(): string {
    return readEnv("APP_URL") ?? "http://localhost:3000";
  },
  get geminiApiKey(): string | undefined {
    return readEnv("GEMINI_API_KEY");
  },
  get openaiApiKey(): string | undefined {
    return readEnv("OPENAI_API_KEY");
  },
  get googleClientId(): string | undefined {
    return readEnv("GOOGLE_CLIENT_ID");
  },
  get googleClientSecret(): string | undefined {
    return readEnv("GOOGLE_CLIENT_SECRET");
  },
  get googleRedirectUri(): string {
    return readEnv("GOOGLE_REDIRECT_URI") ?? `${this.appUrl}/api/auth/google/callback`;
  },
  get cronSecret(): string | undefined {
    return readEnv("CRON_SECRET");
  },
};

export interface IntegrationReadiness {
  mongodbConfigured: boolean;
  geminiConfigured: boolean;
  openaiConfigured: boolean;
  googleOAuthConfigured: boolean;
}

export function getIntegrationReadiness(): IntegrationReadiness {
  return {
    mongodbConfigured: Boolean(serverEnv.mongodbUri),
    geminiConfigured: Boolean(serverEnv.geminiApiKey),
    openaiConfigured: Boolean(serverEnv.openaiApiKey),
    googleOAuthConfigured: Boolean(serverEnv.googleClientId && serverEnv.googleClientSecret),
  };
}
