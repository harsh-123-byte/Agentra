import Link from "next/link";
import { BrandMark } from "@/components/ui/BrandMark";

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-2 text-sm font-medium">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-surface text-brand-accent">
              <BrandMark className="h-4 w-4" />
            </span>
            <span>agentra</span>
          </Link>
          <Link href="/login" className="text-xs font-medium text-brand-accent hover:underline">
            Sign in
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-6 py-12 text-sm leading-relaxed text-muted">
        <h1 className="text-2xl font-semibold text-foreground">Terms of Service</h1>
        <p className="text-xs text-muted">Last updated: November 28, 2026</p>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-foreground">1. Acceptable Use</h2>
          <p>
            Agentra provides a workspace for configuring and running AI agents with your own
            LLM API keys and connected integrations. You are responsible for the instructions,
            credentials, and data processed within your workspace.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-foreground">2. Third-Party Services</h2>
          <p>
            AI completions and Gmail integrations rely on third-party providers (Google Gemini,
            OpenAI, and Google Workspace). Availability and rate limits are subject to each
            provider&apos;s terms and quotas.
          </p>
        </section>
      </main>
    </div>
  );
}
