"use client";

import { useEffect, useState, type FormEvent } from "react";
import { CheckSquare, Loader2, Plus, Trash2 } from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/http/client";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { PriorityBadge, TaskStatusBadge } from "@/components/ui/Badges";
import type { TaskDTO, TaskPriority, TaskStatus } from "@/types/agent";

export function TaskBoardClient() {
  const [tasks, setTasks] = useState<TaskDTO[]>([]);
  const [filter, setFilter] = useState<"all" | TaskStatus>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiFetch<{ tasks: TaskDTO[] }>("/api/tasks")
      .then((res) => setTasks(res.tasks))
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load tasks.")
      )
      .finally(() => setLoading(false));
  }, []);

  async function handleCreateTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const { task } = await apiFetch<{ task: TaskDTO }>("/api/tasks", {
        method: "POST",
        body: JSON.stringify({ title, description, priority }),
      });
      setTasks((prev) => [task, ...prev]);
      setTitle("");
      setDescription("");
      setPriority("medium");
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to create task.");
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(taskId: string, status: TaskStatus) {
    try {
      const { task } = await apiFetch<{ task: TaskDTO }>(`/api/tasks/${taskId}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setTasks((prev) => prev.map((t) => (t.id === task.id ? task : t)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update task.");
    }
  }

  async function handleDelete(taskId: string) {
    try {
      await apiFetch(`/api/tasks/${taskId}`, { method: "DELETE" });
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete task.");
    }
  }

  const visibleTasks =
    filter === "all" ? tasks : tasks.filter((t) => t.status === filter);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Tasks &amp; Action Items</h1>
          <p className="mt-1 text-sm text-muted">
            Manage manual tasks and AI-extracted follow-ups persisted in MongoDB.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
        >
          <Plus className="h-4 w-4" />
          New Task
        </button>
      </div>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter tasks by status">
        {(
          [
            { id: "all", label: "All" },
            { id: "todo", label: "To Do" },
            { id: "in_progress", label: "In Progress" },
            { id: "done", label: "Done" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={filter === tab.id}
            onClick={() => setFilter(tab.id)}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
              filter === tab.id
                ? "bg-brand text-white"
                : "border border-border bg-surface text-muted hover:text-foreground"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-700 dark:text-rose-300"
        >
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="h-48 animate-pulse rounded-2xl border border-border bg-surface" />
      ) : visibleTasks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-surface p-12 text-center">
          <CheckSquare className="mx-auto h-8 w-8 text-muted" />
          <p className="mt-3 text-sm font-semibold">No tasks in this view</p>
          <p className="mt-1 text-xs text-muted">
            Create a task or run AI Triage on an email to extract action items.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {visibleTasks.map((task) => (
            <li
              key={task.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-surface p-5"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2
                    className={`text-sm font-semibold ${
                      task.status === "done" ? "line-through text-muted" : ""
                    }`}
                  >
                    {task.title}
                  </h2>
                  <TaskStatusBadge status={task.status} />
                  <PriorityBadge priority={task.priority} />
                </div>
                {task.description ? (
                  <p className="mt-1.5 text-xs text-muted">{task.description}</p>
                ) : null}
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor={`status-${task.id}`} className="sr-only">
                  Task status
                </label>
                <select
                  id={`status-${task.id}`}
                  value={task.status}
                  onChange={(e) =>
                    handleStatusChange(task.id, e.target.value as TaskStatus)
                  }
                  className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-medium"
                >
                  <option value="todo">To Do</option>
                  <option value="in_progress">In Progress</option>
                  <option value="done">Done</option>
                </select>
                <button
                  type="button"
                  onClick={() => handleDelete(task.id)}
                  aria-label={`Delete ${task.title}`}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Create Task"
        description="Save a new action item to your isolated MongoDB workspace."
      >
        <form onSubmit={handleCreateTask} className="space-y-4">
          <div>
            <label htmlFor="task-title" className="block text-sm font-medium">
              Title <span aria-hidden="true">*</span>
            </label>
            <input
              id="task-title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Send Q4 roadmap update"
              className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="task-desc" className="block text-sm font-medium">
              Description
            </label>
            <textarea
              id="task-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="task-priority" className="block text-sm font-medium">
              Priority
            </label>
            <select
              id="task-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-border px-4 py-2 text-sm font-medium hover:bg-surface-muted"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Save Task
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
