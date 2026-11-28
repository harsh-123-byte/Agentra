import { NextResponse, type NextRequest } from "next/server";
import { verifyOAuthState } from "@/lib/auth/jwt";
import { getSessionUser, setSessionCookie, toPublicUser } from "@/lib/auth/session";
import { serverEnv } from "@/lib/config/env";
import { connectToDatabase } from "@/lib/db/mongoose";
import { UserModel } from "@/lib/db/models/User";
import {
  createGoogleOAuthClient,
  getGoogleUserProfile,
  saveGmailConnectionTokens,
} from "@/lib/google/oauth";

export async function GET(request: NextRequest) {
  const baseUrl = serverEnv.appUrl;
  const searchParams = request.nextUrl.searchParams;
  const oauthError = searchParams.get("error");
  const code = searchParams.get("code");
  const stateToken = searchParams.get("state");

  const state = stateToken ? await verifyOAuthState(stateToken) : null;
  const errorRedirectPath =
    state?.mode === "connect_gmail" ? "/tools" : "/login";

  if (oauthError) {
    return NextResponse.redirect(
      new URL(
        `${errorRedirectPath}?${state?.mode === "connect_gmail" ? "gmail_error" : "error"}=${encodeURIComponent(oauthError)}`,
        baseUrl
      )
    );
  }

  if (!code || !stateToken) {
    return NextResponse.redirect(new URL("/login?error=missing_oauth_params", baseUrl));
  }

  if (!state) {
    return NextResponse.redirect(new URL("/login?error=invalid_oauth_state", baseUrl));
  }

  try {
    const oauth2Client = createGoogleOAuthClient();
    const { tokens } = await oauth2Client.getToken(code);
    if (!tokens.access_token) {
      throw new Error("Google did not return an access token.");
    }

    const profile = await getGoogleUserProfile(tokens.access_token);
    await connectToDatabase();

    if (state.mode === "connect_gmail" && state.userId) {
      const currentUser = await getSessionUser();
      if (!currentUser || currentUser.id !== state.userId) {
        return NextResponse.redirect(
          new URL("/login?error=session_mismatch", baseUrl)
        );
      }

      await saveGmailConnectionTokens({
        userId: state.userId,
        googleEmail: profile.email,
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token ?? undefined,
        expiryDate: tokens.expiry_date,
        scopes: tokens.scope ? tokens.scope.split(" ") : [],
      });
      return NextResponse.redirect(new URL("/tools?gmail=connected", baseUrl));
    }

    let user = await UserModel.findOne({
      $or: [{ googleId: profile.googleId }, { email: profile.email }],
    });

    if (!user) {
      user = await UserModel.create({
        name: profile.name,
        email: profile.email,
        authProvider: "google",
        googleId: profile.googleId,
        avatarUrl: profile.avatarUrl,
      });
    } else if (!user.googleId) {
      user.googleId = profile.googleId;
      if (profile.avatarUrl && !user.avatarUrl) {
        user.avatarUrl = profile.avatarUrl;
      }
      await user.save();
    }

    const publicUser = toPublicUser(user);
    await setSessionCookie({
      id: publicUser.id,
      email: publicUser.email,
      name: publicUser.name,
    });

    return NextResponse.redirect(new URL("/dashboard", baseUrl));
  } catch (error) {
    console.error("[Agentra Google OAuth Callback Error]", error);
    return NextResponse.redirect(
      new URL(
        `${errorRedirectPath}?${state.mode === "connect_gmail" ? "gmail_error" : "error"}=oauth_callback_failed`,
        baseUrl
      )
    );
  }
}
