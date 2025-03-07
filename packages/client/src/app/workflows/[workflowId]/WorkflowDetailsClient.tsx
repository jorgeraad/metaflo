'use client';

import React from 'react';
import dynamic from 'next/dynamic';

// Dynamic import with ssr: false is now in a client component
const WorkflowDetailsPage = dynamic(() => import('../../pages/WorkflowDetailsPage'), { 
  ssr: false,
  loading: () => <div>Loading...</div>
});

export default function WorkflowDetailsClient({ workflowId }: { workflowId: string }) {
  return <WorkflowDetailsPage workflowId={workflowId} />;
} 