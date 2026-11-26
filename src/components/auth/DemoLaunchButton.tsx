"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Sparkles } from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/http/client";

export function DemoLaunchButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleLaunch() {
    setLoading(true);
    setError("");
    try {
      await apiFetch("/api/auth/demo", { method: "POST" });
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setLoading(false);
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to start demo workspace."
      );
    }
  }

  return (
    <div className="inline-flex flex-col items-center">
      <button
        type="button"
        onClick={handleLaunch}
        disabled={loading}
        className="inline-flex items-center gap-2 rounded-xl bg-brand px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-90 disabled:opacity-60"
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Sparkles className="h-4 w-4" />
        )}
        Open Local Workspace
      </button>
      {error ? (
        <p className="mt-2 text-xs text-rose-600 dark:text-rose-400">{error}</p>
      ) : null}
    </div>
  );
}
