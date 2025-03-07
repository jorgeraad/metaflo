'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import { motion } from 'framer-motion';
import './WorkflowRuns.css';

// Dynamic import with ssr: false is now in a client component
const WorkflowRunsPage = dynamic(() => import('../../../pages/WorkflowRunsPage'), { 
  ssr: false,
  loading: () => (
    <div className="loading-container">
      <div className="loading-pulse">Loading runs...</div>
    </div>
  )
});

export default function WorkflowRunsClient({ workflowId }: { workflowId: string }) {
  const pageVariants = {
    initial: { opacity: 0, y: 20 },
    animate: { 
      opacity: 1, 
      y: 0,
      transition: { duration: 0.5, ease: [0.25, 0.1, 0.25, 1.0] }
    },
    exit: { 
      opacity: 0, 
      y: -20,
      transition: { duration: 0.3 }
    }
  };

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
    >
      <WorkflowRunsPage params={{ workflowId }} />
    </motion.div>
  );
} 