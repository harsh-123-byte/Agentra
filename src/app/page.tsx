import Link from "next/link";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Bot,
  Brain,
  Briefcase,
  Cpu,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { BrandMark } from "@/components/ui/BrandMark";
import { DemoLaunchButton } from "@/components/auth/DemoLaunchButton";

const CAPABILITIES = [
  {
    icon: Bot,
    title: "Agent Threads & Execution",
    description:
      "Run custom instructions in a distraction-free workspace with visible steps, tool calls, latency, and token telemetry.",
  },
  {
    icon: Cpu,
    title: "Gemini & OpenAI Keys",
    description:
      "Store API keys encrypted with AES-256-GCM on the server and verify live connectivity before binding them to agents.",
  },
  {
    icon: Brain,
    title: "Persistent Memory & Skills",
    description:
      "Attach structured context blocks and Markdown playbooks across multiple agents without repeating prompts.",
  },
  {
    icon: Mail,
    title: "Gmail Sync & AI Triage",
    description:
      "Connect Gmail via Google OAuth 2.0 to summarize inbox threads and automatically extract actionable tasks.",
  },
  {
    icon: Briefcase,
    title: "Job Auto-Apply Pipeline",
    description:
      "Match incoming job emails against your Candidate Profile, tailor cover letters, and draft or send recruiter replies.",
  },
  {
    icon: ShieldCheck,
    title: "Multi-Tenant Isolation",
    description:
      "Protected Next.js routes, HTTP-only JWT sessions, and strict user-scoped MongoDB queries on every endpoint.",
  },
];

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-2.5 text-[15px] font-medium tracking-tight">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-surface text-brand-accent">
              <BrandMark className="h-4 w-4" />
            </span>
            <span>agentra</span>
          </Link>

          <nav aria-label="Primary" className="flex items-center gap-2">
            <Link
              href="/login"
              className="rounded-full px-4 py-1.5 text-sm font-medium text-muted transition hover:bg-surface-muted hover:text-foreground"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="rounded-full bg-brand px-4 py-1.5 text-sm font-medium text-white transition hover:brightness-110"
            >
              Get started
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-5xl px-6 py-20 sm:py-28">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-medium tracking-wide text-brand-accent uppercase">
              Personal &amp; Developer Agent Workspace
            </p>
            <h1 className="mt-4 font-serif text-4xl font-normal tracking-tight text-foreground sm:text-5xl">
              Where instructions meet observable execution.
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-muted sm:text-base">
              Configure Gemini and OpenAI models, attach persistent memory and Markdown
              skills, connect Gmail with OAuth 2.0, and inspect every agent step cleanly.
            </p>

            {/* Perplexity-inspired centered action composer */}
            <div className="mx-auto mt-9 max-w-xl rounded-2xl border border-border bg-surface p-4 text-left">
              <p className="text-sm text-muted">
                &ldquo;Sync my inbox, match open engineering roles against my profile, and
                prepare tailored drafts…&rdquo;
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
                <div className="flex items-center gap-2 text-xs text-muted">
                  <span className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2.5 py-1">
                    <Activity className="h-3 w-3 text-brand-accent" />
                    Traceable Runs
                  </span>
                  <span className="hidden sm:inline-flex items-center gap-1 rounded-full border border-border bg-background px-2.5 py-1">
                    Gemini &amp; OpenAI
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <DemoLaunchButton />
                  <Link
                    href="/register"
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-background px-4 text-xs font-medium text-foreground transition hover:bg-surface-muted"
                  >
                    Create account
                    <ArrowRight className="h-3.5 w-3.5 text-muted" />
                  </Link>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-20 grid gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-3">
            {CAPABILITIES.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.title}
                  className="bg-surface p-6 transition hover:bg-surface-muted/40"
                >
                  <div className="flex items-center justify-between">
                    <Icon strokeWidth={1.75} className="h-4 w-4 text-brand-accent" />
                    <ArrowUpRight className="h-3.5 w-3.5 text-muted/60" />
                  </div>
                  <h2 className="mt-4 text-sm font-semibold text-foreground">{item.title}</h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted">
                    {item.description}
                  </p>
                </article>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-border py-5 text-xs text-muted">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-6">
          <span>Agentra · Next.js App Router · MongoDB · Gemini &amp; OpenAI</span>
          <div className="flex items-center gap-4">
            <Link href="/privacy" className="hover:text-foreground">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-foreground">
              Terms of Service
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
