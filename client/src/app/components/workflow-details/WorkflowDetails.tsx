'use client';

import { useState, useEffect } from 'react';
import styles from './WorkflowDetails.module.css';
import 'prismjs/themes/prism-tomorrow.css';

type WorkflowDetailsProps = {
  workflowId: string;
};

export default function WorkflowDetails({ workflowId }: WorkflowDetailsProps) {
  const [loading, setLoading] = useState(true);
  
  useEffect(() => {
    // Simulating data loading
    const timer = setTimeout(() => {
      setLoading(false);
    }, 1000);
    
    return () => clearTimeout(timer);
  }, []);
  
  if (loading) {
    return <div className={styles.emptyState}>Loading workflow details...</div>;
  }
  
  return (
    <div>
      <div className={styles.workflowActions}>
        <button>Run Workflow</button>
        <button className="cancel-button">Delete</button>
      </div>
      
      <div className={styles.workflowStatsGrid}>
        {/* Example stats */}
        <div>
          <h3>Total Runs</h3>
          <div className={styles.metricValue}>42</div>
        </div>
        <div>
          <h3>Success Rate</h3>
          <div className={styles.metricValue}>92%</div>
        </div>
      </div>
      
      <div className={styles.workflowConfigCard}>
        <div className={styles.cardHeader}>
          <h3>Configuration</h3>
          <button>Edit</button>
        </div>
        <div className={styles.codeContainer}>
          <pre>
            <code>{JSON.stringify({ name: 'Sample Workflow', steps: [] }, null, 2)}</code>
          </pre>
        </div>
      </div>
      
      <div className={styles.recentRunsSection}>
        <h3>Recent Runs</h3>
        {/* You would map through actual runs data here */}
        <div className={styles.emptyState}>No recent runs found</div>
      </div>
    </div>
  );
} 