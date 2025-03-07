'use client';

import dynamic from 'next/dynamic';

// Use dynamic import with ssr: false for client components
const RunDetailsPage = dynamic(() => import('../../../../pages/RunDetailsPage'), { 
  ssr: false,
  loading: () => <div>Loading run details...</div>
});

export default function RunDetailsClient({ params }: { params: { workflowId: string, runId: string } }) {
  return <RunDetailsPage params={params} />;
} 