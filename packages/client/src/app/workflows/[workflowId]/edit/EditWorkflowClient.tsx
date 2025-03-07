'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import './EditWorkflow.css';

// Use dynamic import with ssr: false for client components
const EditWorkflowPage = dynamic(() => import('../../../pages/EditWorkflowPage'), { 
  ssr: false,
  loading: () => (
    <div className="loading-container">
      <div className="loading-pulse">Loading editor...</div>
    </div>
  )
});

export default function EditWorkflowClient({ workflowId }: { workflowId: string }) {
  return <EditWorkflowPage workflowId={workflowId} />;
} 