import React from 'react';
import WorkflowRunsClient from './WorkflowRunsClient';

// The page component remains a server component to handle params
export default async function WorkflowRuns({ params }: { params: { workflowId: string } }) {
  // Make sure params is properly awaited
  const { workflowId } = await Promise.resolve(params);
  
  // Use the client component wrapper
  return <WorkflowRunsClient workflowId={workflowId} />;
} 