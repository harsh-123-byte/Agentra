import { ExecutionDetailClient } from "@/components/executions/ExecutionDetailClient";

export default async function ExecutionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ExecutionDetailClient executionId={id} />;
}
