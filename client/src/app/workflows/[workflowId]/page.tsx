import React from 'react';
import WorkflowDetailsClient from './WorkflowDetailsClient';

// The page component remains a server component to handle params
export default async function WorkflowDetails({ params }: { params: { workflowId: string } }) {
  // Make sure params is properly awaited
  const { workflowId } = await Promise.resolve(params);
  
  // Use the client component wrapper
  return <WorkflowDetailsClient workflowId={workflowId} />;
} 