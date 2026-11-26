import { z } from "zod";
import { serverEnv } from "@/lib/config/env";
import { connectToDatabase } from "@/lib/db/mongoose";
import { UserModel } from "@/lib/db/models/User";
import { hashPassword } from "@/lib/auth/password";
import { setSessionCookie, toPublicUser } from "@/lib/auth/session";
import { registerDemoUser } from "@/lib/demo/store";
import { apiError, apiOk, handleRouteError } from "@/lib/http/responses";

const RegisterSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(120),
  email: z.string().trim().email("Enter a valid email address.").toLowerCase(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const input = RegisterSchema.parse(body);

    const passwordHash = await hashPassword(input.password);

    if (!serverEnv.mongodbUri) {
      const demoUser = registerDemoUser({
        name: input.name,
        email: input.email,
        passwordHash,
      });
      if (!demoUser) {
        return apiError(
          "EMAIL_EXISTS",
          "An account with this email address already exists.",
          409
        );
      }
      await setSessionCookie({
        id: demoUser.id,
        email: demoUser.email,
        name: demoUser.name,
      });
      return apiOk({ user: demoUser }, 201);
    }

    await connectToDatabase();
    const existing = await UserModel.findOne({ email: input.email });
    if (existing) {
      return apiError(
        "EMAIL_EXISTS",
        "An account with this email address already exists.",
        409
      );
    }

    const created = await UserModel.create({
      name: input.name,
      email: input.email,
      passwordHash,
      authProvider: "credentials",
    });

    const publicUser = toPublicUser(created);
    await setSessionCookie({
      id: publicUser.id,
      email: publicUser.email,
      name: publicUser.name,
    });

    return apiOk({ user: publicUser }, 201);
  } catch (error) {
    return handleRouteError(error);
  }
}
