import { FC } from 'react';
import React from 'react';
import Link from 'next/link';
import { ApolloError } from '@apollo/client';
import LoadingState from './LoadingState';
import StatusBadge from './StatusBadge';
import './WorkflowRunsList.css';
import { WorkflowRun as GraphQLWorkflowRun } from '../generated/graphql';
import { calculateDuration } from '../utils/formUtils';

// Local interface that matches the component's expectations
export interface WorkflowRun {
    id: string;
    workflowId: string;
    status: 'RUNNING' | 'COMPLETED' | 'FAILED';
    startedAt: string;
    completedAt?: string;
}

interface WorkflowRunsListProps {
    workflowId: string;
    runs?: WorkflowRun[];
    loading?: boolean;
    error?: ApolloError;
    limit?: number;
}

const WorkflowRunsList: FC<WorkflowRunsListProps> = ({
    workflowId,
    runs,
    loading,
    error,
    limit
}) => {
    const formatDate = (dateString: string) => {
        const date = new Date(dateString);
        return date.toISOString();
    };

    const getStatusType = (status: string): 'running' | 'completed' | 'failed' => {
        return status.toLowerCase() as 'running' | 'completed' | 'failed';
    };

    const getStatusColor = (status: string): string => {
        switch (status.toLowerCase()) {
            case 'running':
                return 'var(--status-running)';
            case 'completed':
                return 'var(--status-completed)';
            case 'failed':
                return 'var(--status-failed)';
            default:
                return 'var(--text-secondary)';
        }
    };

    // Display limited number of runs if specified
    const displayRuns = limit && runs ? runs.slice(0, limit) : runs;

    if (loading) {
        return <LoadingState message="Loading workflow runs..." />;
    }

    if (error) {
        return <div className="error-state">Error loading workflow runs: {error.message}</div>;
    }

    if (!displayRuns || displayRuns.length === 0) {
        return <div className="empty-state">No runs found for this workflow</div>;
    }

    return (
        <div className="workflow-runs-table">
            <div className="table-header">
                <div className="header-cell">Run ID</div>
                <div className="header-cell">Status</div>
                <div className="header-cell">Start Time</div>
                <div className="header-cell">End Time</div>
                <div className="header-cell">Duration</div>
            </div>
            <div className="table-body">
                {displayRuns.map((run) => (
                    <Link
                        key={run.id}
                        href={`/workflows/${workflowId}/runs/${run.id}`}
                        className="table-row"
                    >
                        <div className="table-cell run-id">
                            <span className="run-id-text">#{run.id}</span>
                        </div>
                        <div className="table-cell status">
                            <StatusBadge status={getStatusType(run.status)} />
                        </div>
                        <div className="table-cell timestamp">
                            {formatDate(run.startedAt)}
                        </div>
                        <div className="table-cell timestamp">
                            {run.completedAt ? formatDate(run.completedAt) : '-'}
                        </div>
                        <div className="table-cell duration">
                            {calculateDuration(run.startedAt, run.completedAt)}
                        </div>
                    </Link>
                ))}
            </div>
        </div>
    );
};

export default WorkflowRunsList;