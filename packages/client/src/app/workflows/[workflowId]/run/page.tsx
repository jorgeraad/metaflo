import RunWorkflowClient from './RunWorkflowClient';

export default async function RunWorkflow({ params }: { params: Promise<{ workflowId: string }> }) {
  const awaitedParams = await params;
  return <RunWorkflowClient params={awaitedParams} />;
} 