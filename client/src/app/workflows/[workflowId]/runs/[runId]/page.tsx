import RunDetailsClient from './RunDetailsClient';

export default async function RunDetails({ params }: { params: { workflowId: string, runId: string } }) {
  // Properly await params in a server component
  const awaitedParams = await Promise.resolve(params);
  return <RunDetailsClient params={awaitedParams} />;
} 