import { AgentDetailsClient } from "@/components/agents/AgentDetailsClient";

export default async function AgentDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <AgentDetailsClient agentId={id} />;
}
