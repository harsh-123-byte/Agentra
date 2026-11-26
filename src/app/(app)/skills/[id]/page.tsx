import { SkillDetailClient } from "@/components/skills/SkillDetailClient";

export default async function SkillDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <SkillDetailClient skillId={id} />;
}
