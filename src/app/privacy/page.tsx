import Link from "next/link";
import { BrandMark } from "@/components/ui/BrandMark";

export default function PrivacyPolicyPage() {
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
        <h1 className="text-2xl font-semibold text-foreground">Privacy Policy</h1>
        <p className="text-xs text-muted">Last updated: November 28, 2026</p>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-foreground">1. Information We Collect</h2>
          <p>
            When you create an account or sign in with Google, Agentra collects your name,
            email address, and profile avatar to authenticate and isolate your workspace data.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-foreground">2. Gmail Data &amp; Permissions</h2>
          <p>
            If you connect your Gmail account via Google OAuth 2.0, Agentra requests
            Gmail permissions (<code className="font-mono text-xs">gmail.readonly</code>,{" "}
            <code className="font-mono text-xs">gmail.compose</code>, and{" "}
            <code className="font-mono text-xs">gmail.send</code>) solely to search, display, and
            analyze emails for the AI agents you configure, and—when you enable Job Auto-Apply or
            explicitly click Send/Draft—to create drafts or send tailored job application emails
            on your behalf. Agentra never sells user data, never uses Gmail data to train public
            AI models, and never deletes emails.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-foreground">3. Security &amp; Data Isolation</h2>
          <p>
            OAuth access/refresh tokens and LLM API keys are encrypted on the server using
            AES-256-GCM before storage in MongoDB Atlas. Every database query is strictly scoped
            to your authenticated user ID. You can disconnect your Gmail account at any time from
            the Tools page.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-foreground">4. Google API Services User Data Policy</h2>
          <p>
            Agentra&apos;s use and transfer of information received from Google APIs adheres to the
            Google API Services User Data Policy, including the Limited Use requirements.
          </p>
        </section>
      </main>
    </div>
  );
}
