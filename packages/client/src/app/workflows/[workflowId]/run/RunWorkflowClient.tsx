'use client'; // This marks this component as a Client Component

import dynamic from 'next/dynamic';

// Now it's safe to use dynamic import with ssr: false in a Client Component
const RunWorkflowPage = dynamic(() => import('../../../pages/RunWorkflowPage'), { 
  ssr: false,
  loading: () => <div>Loading workflow runner...</div>
});

export default function RunWorkflowClient({ params }: { params: { workflowId: string } }) {
  return <RunWorkflowPage params={params} />;
} 