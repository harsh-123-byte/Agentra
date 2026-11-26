import { Suspense } from "react";
import { MemoryClient } from "@/components/memory/MemoryClient";
import { PageCardsSkeleton } from "@/components/ui/Skeleton";

export default function MemoryPage() {
  return (
    <Suspense fallback={<PageCardsSkeleton count={4} />}>
      <MemoryClient />
    </Suspense>
  );
}
