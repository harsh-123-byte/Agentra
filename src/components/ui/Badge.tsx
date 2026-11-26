import type { ReactNode } from "react";

export type BadgeTone =
  | "neutral"
  | "indigo"
  | "emerald"
  | "amber"
  | "rose"
  | "sky";

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: "border-border bg-surface-muted text-muted",
  indigo: "border-indigo-500/30 bg-indigo-500/10 text-indigo-300",
  emerald: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
  amber: "border-amber-500/30 bg-amber-500/10 text-amber-400",
  rose: "border-rose-500/30 bg-rose-500/10 text-rose-400",
  sky: "border-sky-500/30 bg-sky-500/10 text-sky-400",
};

export function Badge({
  tone = "neutral",
  className = "",
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
