import { Suspense } from "react";
import { AgentStudioClient } from "@/components/agents/AgentStudioClient";
import { PageCardsSkeleton } from "@/components/ui/Skeleton";

export default function AgentsPage() {
  return (
    <Suspense fallback={<PageCardsSkeleton count={4} />}>
      <AgentStudioClient />
    </Suspense>
  );
}
