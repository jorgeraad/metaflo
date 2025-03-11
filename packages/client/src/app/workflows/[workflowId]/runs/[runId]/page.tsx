import RunDetailsClient from './RunDetailsClient';

export default async function RunDetails({ params }: { params: Promise<{ workflowId: string, runId: string }> }) {
  // Properly await params in a server component
  const awaitedParams = await params;
  return <RunDetailsClient params={awaitedParams} />;
} 