import { Suspense } from "react";
import { ToolsClient } from "@/components/tools/ToolsClient";
import { PageCardsSkeleton } from "@/components/ui/Skeleton";

export default function ToolsPage() {
  return (
    <Suspense fallback={<PageCardsSkeleton count={2} />}>
      <ToolsClient />
    </Suspense>
  );
}
