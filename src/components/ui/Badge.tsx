import type { ReactNode } from "react";

export type BadgeTone =
  | "neutral"
  | "teal"
  | "emerald"
  | "amber"
  | "rose"
  | "sky";

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: "border-border bg-surface-muted text-muted",
  teal: "border-brand/35 bg-brand/10 text-brand-accent",
  emerald: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  amber: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  rose: "border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400",
  sky: "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300",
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
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
