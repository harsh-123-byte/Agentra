import { Suspense } from "react";
import { JobsClient } from "@/components/jobs/JobsClient";
import { PageCardsSkeleton } from "@/components/ui/Skeleton";

export default function JobsPage() {
  return (
    <Suspense fallback={<PageCardsSkeleton count={3} />}>
      <JobsClient />
    </Suspense>
  );
}
