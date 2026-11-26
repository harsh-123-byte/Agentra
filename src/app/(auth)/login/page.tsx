import { Suspense } from "react";
import { AuthForm } from "@/components/auth/AuthForm";
import { AuthSplitShell } from "@/components/auth/AuthSplitShell";

async function LoginContent({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const params = await searchParams;
  const errorMap: Record<string, string> = {
    missing_oauth_params: "Google OAuth callback was missing required parameters.",
    invalid_oauth_state: "Google OAuth session state expired. Please try again.",
    oauth_callback_failed: "Unable to complete Google sign-in. Check server configuration.",
  };

  const initialError = params.error
    ? errorMap[params.error] ?? `Authentication error: ${params.error}`
    : undefined;

  return <AuthForm mode="login" initialError={initialError} redirectTo={params.next} />;
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  return (
    <AuthSplitShell>
      <Suspense fallback={<div className="text-sm text-muted">Loading sign-in…</div>}>
        <LoginContent searchParams={searchParams} />
      </Suspense>
    </AuthSplitShell>
  );
}
