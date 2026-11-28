import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BookOpen,
  Bot,
  Brain,
  Cpu,
  ShieldCheck,
  Sparkles,
  Wrench,
} from "lucide-react";
import { DemoLaunchButton } from "@/components/auth/DemoLaunchButton";

const CAPABILITIES = [
  {
    icon: Bot,
    title: "Agent Studio & Playground",
    description:
      "Compose specialized AI agents with custom system instructions, assigned models, memories, skills, and live execution traces.",
  },
  {
    icon: Cpu,
    title: "Multi-Provider LLM Routing",
    description:
      "Connect Google Gemini and OpenAI keys with AES-256-GCM server-side encryption and real-time connection testing.",
  },
  {
    icon: Brain,
    title: "Persistent Memory & Markdown Skills",
    description:
      "Attach reusable context memories and structured Markdown skill playbooks to any agent in your workspace.",
  },
  {
    icon: Wrench,
    title: "Read-Only Gmail Integration",
    description:
      "Connect Gmail via Google OAuth 2.0 so agents can search and analyze inbox threads safely with read-only permissions.",
  },
  {
    icon: Activity,
    title: "Transparent Execution Logs",
    description:
      "Inspect every run's real execution steps, tool calls, duration, model used, and errors in full detail.",
  },
  {
    icon: ShieldCheck,
    title: "User-Isolated Data",
    description:
      "Protected Next.js routes, HTTP-only JWT sessions, and per-user MongoDB isolation across every resource.",
  },
];

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="border-b border-border bg-surface/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3.5">
          <Link href="/" className="flex items-center gap-2 text-sm font-semibold tracking-tight">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-brand text-white">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
            <span>Agentra</span>
          </Link>

          <nav aria-label="Primary" className="flex items-center gap-2.5">
            <Link
              href="/login"
              className="rounded-lg px-3.5 py-1.5 text-sm font-medium text-muted transition hover:bg-surface-muted hover:text-foreground"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="rounded-lg bg-brand px-3.5 py-1.5 text-sm font-medium text-white transition hover:brightness-110"
            >
              Get started
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-6 py-20 sm:py-24">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-muted">
              <BookOpen className="h-3.5 w-3.5 text-indigo-400" />
              AI Agent Builder Platform
            </span>
            <h1 className="mt-5 text-3xl font-semibold tracking-tight sm:text-5xl">
              Build, equip, and observe AI agents in one workspace.
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-muted sm:text-base">
              Configure Gemini and OpenAI providers, attach persistent memories and
              Markdown skills, connect Gmail read-only tools, and inspect every
              execution trace.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <DemoLaunchButton />
              <Link
                href="/register"
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-border bg-surface px-5 text-sm font-medium transition hover:bg-surface-muted"
              >
                Create account
                <ArrowRight className="h-4 w-4 text-muted" />
              </Link>
            </div>
          </div>

          <div className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {CAPABILITIES.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.title}
                  className="rounded-xl border border-border bg-surface p-5"
                >
                  <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface-muted text-indigo-400">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h2 className="mt-3.5 text-sm font-semibold">{item.title}</h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted">
                    {item.description}
                  </p>
                </article>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-border py-5 text-center text-xs text-muted">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6">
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
