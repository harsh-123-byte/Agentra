import { Suspense } from "react";
import { LLMsClient } from "@/components/llms/LLMsClient";
import { PageCardsSkeleton } from "@/components/ui/Skeleton";

export default function LLMsPage() {
  return (
    <Suspense fallback={<PageCardsSkeleton count={3} />}>
      <LLMsClient />
    </Suspense>
  );
}
