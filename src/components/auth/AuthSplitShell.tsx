import Link from "next/link";
import { Activity, BookOpen, Brain, Cpu, Mail, Sparkles } from "lucide-react";

const AUTH_HIGHLIGHTS = [
  {
    icon: Cpu,
    title: "Multi-Provider LLM Routing",
    description:
      "Configure Google Gemini and OpenAI keys with AES-256-GCM encryption and live connection checks.",
  },
  {
    icon: Brain,
    title: "Persistent Memory & Skills",
    description:
      "Attach reusable context blocks and Markdown skill playbooks to any agent.",
  },
  {
    icon: Mail,
    title: "Read-Only Gmail Integration",
    description:
      "Connect Gmail securely via Google OAuth 2.0 to search and analyze threads.",
  },
  {
    icon: Activity,
    title: "Real-Time Execution Traces",
    description:
      "Inspect step-by-step execution activity, durations, tool calls, and errors.",
  },
];

export function AuthSplitShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto grid min-h-screen max-w-6xl grid-cols-1 lg:grid-cols-2">
        {/* Left Section */}
        <section className="flex flex-col justify-between border-b border-border px-6 py-10 sm:px-10 lg:border-r lg:border-b-0 lg:py-14">
          <div>
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 text-sm font-semibold tracking-tight text-foreground"
            >
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-white">
                <Sparkles className="h-4 w-4" />
              </span>
              <span className="text-base">Agentra</span>
            </Link>

            <div className="mt-10 max-w-md">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-muted">
                <BookOpen className="h-3.5 w-3.5 text-indigo-400" />
                Developer Operations Workspace
              </span>
              <h1 className="mt-4 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
                AI Agent Builder Platform
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-muted">
                Build, configure, and run autonomous AI agents backed by MongoDB,
                Google Gemini, OpenAI, and read-only Gmail tools.
              </p>
            </div>

            <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              {AUTH_HIGHLIGHTS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="rounded-xl border border-border bg-surface p-4"
                  >
                    <div className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface-muted text-indigo-400">
                      <Icon className="h-4 w-4" />
                    </div>
                    <h2 className="mt-3 text-xs font-semibold text-foreground">
                      {item.title}
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-muted">
                      {item.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          <p className="mt-10 text-xs text-muted">
            Agentra · Next.js App Router · TypeScript · MongoDB
          </p>
        </section>

        {/* Right Section */}
        <section className="flex items-center justify-center px-6 py-10 sm:px-10 lg:py-14">
          {children}
        </section>
      </div>
    </div>
  );
}
