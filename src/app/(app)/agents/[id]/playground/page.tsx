import { AgentPlaygroundClient } from "@/components/agents/AgentPlaygroundClient";

export default async function AgentPlaygroundPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <AgentPlaygroundClient agentId={id} />;
}
