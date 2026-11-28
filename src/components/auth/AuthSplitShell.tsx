import Link from "next/link";
import { Activity, Brain, Cpu, Mail } from "lucide-react";
import { BrandMark } from "@/components/ui/BrandMark";

const AUTH_HIGHLIGHTS = [
  {
    icon: Cpu,
    title: "Multi-Provider Model Routing",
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
    title: "Gmail Triage & Job Auto-Apply",
    description:
      "Connect Gmail via Google OAuth 2.0 to read threads, extract tasks, and match open roles.",
  },
  {
    icon: Activity,
    title: "Real-Time Execution Traces",
    description:
      "Inspect step-by-step execution activity, durations, tool calls, and token usage.",
  },
];

export function AuthSplitShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto grid min-h-screen max-w-5xl grid-cols-1 lg:grid-cols-2">
        {/* Left Editorial Column */}
        <section className="flex flex-col justify-between border-b border-border px-6 py-10 sm:px-10 lg:border-r lg:border-b-0 lg:py-14">
          <div>
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 text-[15px] font-medium tracking-tight text-foreground"
            >
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-surface text-brand-accent">
                <BrandMark className="h-4 w-4" />
              </span>
              <span>agentra</span>
            </Link>

            <div className="mt-10 max-w-md">
              <p className="text-xs font-medium tracking-wide text-brand-accent uppercase">
                Agent Workspace
              </p>
              <h1 className="mt-3 font-serif text-3xl font-normal tracking-tight text-foreground sm:text-4xl">
                Quietly structured AI workflows.
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-muted">
                Build, configure, and run autonomous agents backed by MongoDB,
                Google Gemini, OpenAI, and Gmail OAuth 2.0.
              </p>
            </div>

            <div className="mt-10 divide-y divide-border rounded-2xl border border-border bg-surface">
              {AUTH_HIGHLIGHTS.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="flex items-start gap-3.5 p-4">
                    <Icon
                      strokeWidth={1.75}
                      className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent"
                    />
                    <div>
                      <h2 className="text-xs font-semibold text-foreground">
                        {item.title}
                      </h2>
                      <p className="mt-0.5 text-xs leading-relaxed text-muted">
                        {item.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <p className="mt-10 text-xs text-muted">
            Agentra · Next.js App Router · TypeScript · MongoDB
          </p>
        </section>

        {/* Right Form Column */}
        <section className="flex items-center justify-center px-6 py-10 sm:px-10 lg:py-14">
          {children}
        </section>
      </div>
    </div>
  );
}
