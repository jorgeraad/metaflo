import EditWorkflowClient from './EditWorkflowClient';

export default async function EditWorkflow({ params }: { params: Promise<{ workflowId: string }> }) {
  // Properly await params in a server component
  const { workflowId } = await params;
  
  // Pass the resolved workflowId to the client component
  return <EditWorkflowClient workflowId={workflowId} />;
} 