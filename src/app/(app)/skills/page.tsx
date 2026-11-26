import { Suspense } from "react";
import { SkillsClient } from "@/components/skills/SkillsClient";
import { PageCardsSkeleton } from "@/components/ui/Skeleton";

export default function SkillsPage() {
  return (
    <Suspense fallback={<PageCardsSkeleton count={4} />}>
      <SkillsClient />
    </Suspense>
  );
}
