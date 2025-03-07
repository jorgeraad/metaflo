import RunWorkflowClient from './RunWorkflowClient';

export default async function RunWorkflow({ params }: { params: { workflowId: string } }) {
  const awaitedParams = await Promise.resolve(params);
  return <RunWorkflowClient params={awaitedParams} />;
} 