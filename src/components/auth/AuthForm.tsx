"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/http/client";
import { BrandMark } from "@/components/ui/BrandMark";
import { Button } from "@/components/ui/Button";
import type { PublicUser } from "@/types/auth";

interface AuthFormProps {
  mode: "login" | "register";
  initialError?: string;
  redirectTo?: string;
}

export function AuthForm({ mode, initialError, redirectTo }: AuthFormProps) {
  const router = useRouter();
  const isRegister = mode === "register";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState(initialError ?? "");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");

    if (isRegister && password !== confirmPassword) {
      setErrorMessage("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = isRegister ? "/api/auth/register" : "/api/auth/login";
      const payload = isRegister
        ? { name, email, password }
        : { email, password, rememberMe };
      await apiFetch<{ user: PublicUser }>(endpoint, {
        method: "POST",
        body: JSON.stringify(payload),
      });

      const target =
        redirectTo && redirectTo.startsWith("/") && !redirectTo.startsWith("//")
          ? redirectTo
          : "/dashboard";
      router.push(target);
      router.refresh();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Unable to complete authentication. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleSignIn() {
    setErrorMessage("");
    setGoogleLoading(true);
    try {
      const { url } = await apiFetch<{ url: string }>(
        "/api/auth/google/url?mode=login"
      );
      window.location.href = url;
    } catch (err) {
      setGoogleLoading(false);
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : "Google OAuth is not configured on the server."
      );
    }
  }

  async function handleLocalWorkspace() {
    setErrorMessage("");
    setDemoLoading(true);
    try {
      await apiFetch<{ user: PublicUser }>("/api/auth/demo", { method: "POST" });
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setDemoLoading(false);
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : "Local workspace preview is disabled when MongoDB is configured."
      );
    }
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-7">
      <Link href="/" className="inline-flex items-center gap-2 font-medium tracking-tight">
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-background text-brand-accent">
          <BrandMark className="h-4 w-4" />
        </span>
        <span className="text-[15px]">agentra</span>
      </Link>

      <h1 className="mt-5 font-serif text-2xl font-normal tracking-tight">
        {isRegister ? "Create your workspace" : "Welcome back"}
      </h1>
      <p className="mt-1 text-xs text-muted">
        {isRegister
          ? "Set up your Agentra account to build and run AI agents."
          : "Sign in to manage your agents, LLMs, memory, and executions."}
      </p>

      <div aria-live="polite" className="mt-4">
        {errorMessage ? (
          <div
            role="alert"
            className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300"
          >
            {errorMessage}
          </div>
        ) : null}
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        {isRegister ? (
          <div>
            <label htmlFor="full-name" className="block text-xs font-medium">
              Full name <span className="text-rose-400" aria-hidden="true">*</span>
            </label>
            <input
              id="full-name"
              name="name"
              type="text"
              autoComplete="name"
              required
              minLength={2}
              enterKeyHint="next"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ada Lovelace"
              className="agentra-input mt-1.5 h-10 w-full rounded-lg border border-border bg-background px-3 text-sm"
            />
            <p className="field-error-msg mt-1 text-xs text-rose-400">
              Name must be at least 2 characters.
            </p>
          </div>
        ) : null}

        <div>
          <label htmlFor="email" className="block text-xs font-medium">
            Email address <span className="text-rose-400" aria-hidden="true">*</span>
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            spellCheck={false}
            required
            enterKeyHint="next"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
            className="agentra-input mt-1.5 h-10 w-full rounded-lg border border-border bg-background px-3 text-sm"
          />
          <p className="field-error-msg mt-1 text-xs text-rose-400">
            Enter a valid email address.
          </p>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="password" className="block text-xs font-medium">
              Password <span className="text-rose-400" aria-hidden="true">*</span>
            </label>
            <button
              type="button"
              aria-pressed={showPassword}
              aria-label={showPassword ? "Hide password" : "Show password"}
              onClick={() => setShowPassword((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs text-muted hover:text-foreground"
            >
              {showPassword ? (
                <>
                  <EyeOff className="h-3.5 w-3.5" /> Hide
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" /> Show
                </>
              )}
            </button>
          </div>

          {isRegister ? (
            <p id="password-rules" className="mt-1 text-[11px] text-muted">
              Minimum 8 characters.
            </p>
          ) : null}

          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete={isRegister ? "new-password" : "current-password"}
            required
            minLength={isRegister ? 8 : 1}
            enterKeyHint={isRegister ? "next" : "done"}
            aria-describedby={isRegister ? "password-rules" : undefined}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="agentra-input mt-1.5 h-10 w-full rounded-lg border border-border bg-background px-3 text-sm"
          />
          <p className="field-error-msg mt-1 text-xs text-rose-400">
            {isRegister
              ? "Password must be at least 8 characters."
              : "Password is required."}
          </p>
        </div>

        {isRegister ? (
          <div>
            <label htmlFor="confirm-password" className="block text-xs font-medium">
              Confirm password <span className="text-rose-400" aria-hidden="true">*</span>
            </label>
            <input
              id="confirm-password"
              name="confirmPassword"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={8}
              enterKeyHint="done"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="agentra-input mt-1.5 h-10 w-full rounded-lg border border-border bg-background px-3 text-sm"
            />
          </div>
        ) : (
          <label className="flex items-center gap-2 text-xs text-muted">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-3.5 w-3.5 rounded"
            />
            Remember me for 7 days
          </label>
        )}

        <Button
          type="submit"
          size="lg"
          loading={submitting}
          disabled={googleLoading || demoLoading}
          className="w-full"
        >
          {isRegister ? "Create account" : "Sign in"}
        </Button>
      </form>

      <div className="my-5 flex items-center gap-3 text-xs text-muted">
        <div className="h-px flex-1 bg-border" />
        <span>or continue with</span>
        <div className="h-px flex-1 bg-border" />
      </div>

      <div className="space-y-2.5">
        <Button
          variant="outline"
          size="lg"
          loading={googleLoading}
          disabled={submitting || demoLoading}
          onClick={() => void handleGoogleSignIn()}
          className="w-full"
        >
          Continue with Google
        </Button>
        <Button
          variant="secondary"
          size="lg"
          loading={demoLoading}
          disabled={submitting || googleLoading}
          onClick={() => void handleLocalWorkspace()}
          className="w-full"
        >
          Open Local Workspace (No DB Required)
        </Button>
      </div>

      <p className="mt-5 text-center text-xs text-muted">
        {isRegister ? (
          <>
            Already have an account?{" "}
            <Link href="/login" className="font-medium text-brand-accent hover:underline">
              Sign in
            </Link>
          </>
        ) : (
          <>
            New to Agentra?{" "}
            <Link href="/register" className="font-medium text-brand-accent hover:underline">
              Create an account
            </Link>
          </>
        )}
      </p>
    </div>
  );
}
