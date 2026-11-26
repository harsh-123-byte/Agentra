import type { LLMProviderId } from "@/types/llm";
import type { TaskPriority, TaskStatus } from "@/types/agent";
import type { EmailCategory } from "@/types/gmail";

export function ProviderBadge({ provider }: { provider: LLMProviderId }) {
  const isGemini = provider === "gemini";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
        isGemini
          ? "bg-blue-500/15 text-blue-600 dark:text-blue-300"
          : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
      }`}
    >
      {isGemini ? "Gemini" : "OpenAI"}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: TaskPriority }) {
  const styles: Record<TaskPriority, string> = {
    high: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
    medium: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
    low: "bg-slate-500/15 text-slate-700 dark:text-slate-300",
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${styles[priority]}`}
    >
      {priority}
    </span>
  );
}

export function TaskStatusBadge({ status }: { status: TaskStatus }) {
  const map: Record<TaskStatus, { label: string; cls: string }> = {
    todo: {
      label: "To Do",
      cls: "bg-slate-500/15 text-slate-700 dark:text-slate-300",
    },
    in_progress: {
      label: "In Progress",
      cls: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300",
    },
    done: {
      label: "Done",
      cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
    },
  };
  const item = map[status];
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${item.cls}`}
    >
      {item.label}
    </span>
  );
}

export function EmailCategoryBadge({ category }: { category: EmailCategory }) {
  const map: Record<EmailCategory, { label: string; cls: string }> = {
    urgent: { label: "Urgent", cls: "bg-rose-500/15 text-rose-700 dark:text-rose-300" },
    action_required: {
      label: "Action Required",
      cls: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
    },
    fyi: { label: "FYI", cls: "bg-sky-500/15 text-sky-700 dark:text-sky-300" },
    newsletter: {
      label: "Newsletter",
      cls: "bg-purple-500/15 text-purple-700 dark:text-purple-300",
    },
    other: { label: "Other", cls: "bg-slate-500/15 text-slate-700 dark:text-slate-300" },
  };
  const item = map[category];
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${item.cls}`}
    >
      {item.label}
    </span>
  );
}
