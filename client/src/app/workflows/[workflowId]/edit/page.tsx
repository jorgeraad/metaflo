import EditWorkflowClient from './EditWorkflowClient';

export default async function EditWorkflow({ params }: { params: { workflowId: string } }) {
  // Properly await params in a server component
  const { workflowId } = await Promise.resolve(params);
  
  // Pass the resolved workflowId to the client component
  return <EditWorkflowClient workflowId={workflowId} />;
} 