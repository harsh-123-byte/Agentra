import { z } from "zod";
import { serverEnv } from "@/lib/config/env";
import { connectToDatabase } from "@/lib/db/mongoose";
import { UserModel } from "@/lib/db/models/User";
import { verifyPassword } from "@/lib/auth/password";
import { setSessionCookie, toPublicUser } from "@/lib/auth/session";
import { findDemoUserWithHashByEmail } from "@/lib/demo/store";
import { apiError, apiOk, handleRouteError } from "@/lib/http/responses";

const LoginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address.").toLowerCase(),
  password: z.string().min(1, "Password is required."),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const input = LoginSchema.parse(body);

    if (!serverEnv.mongodbUri) {
      const demoRecord = findDemoUserWithHashByEmail(input.email);
      if (!demoRecord || !demoRecord.passwordHash) {
        return apiError(
          "INVALID_CREDENTIALS",
          "Invalid email or password. Use 'Try Demo Workspace' or register a local demo account.",
          401
        );
      }
      const okPass = await verifyPassword(input.password, demoRecord.passwordHash);
      if (!okPass) {
        return apiError("INVALID_CREDENTIALS", "Invalid email or password.", 401);
      }
      await setSessionCookie({
        id: demoRecord.id,
        email: demoRecord.email,
        name: demoRecord.name,
      });
      return apiOk({ user: demoRecord });
    }

    await connectToDatabase();
    const user = await UserModel.findOne({ email: input.email }).select("+passwordHash");

    if (!user || !user.passwordHash) {
      return apiError(
        "INVALID_CREDENTIALS",
        "Invalid email or password. If you registered with Google, sign in with Google.",
        401
      );
    }

    const isValid = await verifyPassword(input.password, user.passwordHash);
    if (!isValid) {
      return apiError("INVALID_CREDENTIALS", "Invalid email or password.", 401);
    }

    const publicUser = toPublicUser(user);
    await setSessionCookie({
      id: publicUser.id,
      email: publicUser.email,
      name: publicUser.name,
    });

    return apiOk({ user: publicUser });
  } catch (error) {
    return handleRouteError(error);
  }
}
