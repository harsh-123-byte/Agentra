import { z } from "zod";
import { requireApiUser, toPublicUser } from "@/lib/auth/session";
import { getIntegrationReadiness, serverEnv } from "@/lib/config/env";
import { connectToDatabase, isDatabaseConnected } from "@/lib/db/mongoose";
import { UserModel } from "@/lib/db/models/User";
import { updateDemoUserSettings } from "@/lib/demo/store";
import { getGmailConnectionStatus } from "@/lib/services/inboxService";
import { apiOk, handleRouteError } from "@/lib/http/responses";

const UpdateSettingsSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  preferences: z
    .object({
      defaultProvider: z.enum(["gemini", "openai"]).optional(),
      defaultModel: z.string().trim().min(2).max(80).optional(),
      theme: z.enum(["system", "light", "dark"]).optional(),
    })
    .optional(),
});

export async function GET() {
  try {
    const user = await requireApiUser();
    const [gmail, readiness] = await Promise.all([
      getGmailConnectionStatus(user.id),
      Promise.resolve(getIntegrationReadiness()),
    ]);

    return apiOk({
      user,
      gmail,
      readiness: {
        ...readiness,
        mongodbConnected: isDatabaseConnected(),
      },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const currentUser = await requireApiUser();
    const body = await request.json();
    const input = UpdateSettingsSchema.parse(body);

    if (!serverEnv.mongodbUri) {
      const updated = updateDemoUserSettings(currentUser.id, input);
      return apiOk({ user: updated ?? currentUser });
    }

    await connectToDatabase();
    const user = await UserModel.findById(currentUser.id);
    if (!user) {
      return apiOk({ user: currentUser });
    }

    if (input.name) {
      user.name = input.name;
    }
    if (input.preferences) {
      user.preferences = {
        defaultProvider:
          input.preferences.defaultProvider ?? user.preferences.defaultProvider,
        defaultModel:
          input.preferences.defaultModel ?? user.preferences.defaultModel,
        theme: input.preferences.theme ?? user.preferences.theme,
      };
    }

    await user.save();
    return apiOk({ user: toPublicUser(user) });
  } catch (error) {
    return handleRouteError(error);
  }
}
