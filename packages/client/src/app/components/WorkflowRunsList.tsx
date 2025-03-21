import { FC } from 'react';
import React from 'react';
import Link from 'next/link';
import { ApolloError } from '@apollo/client';
import Card from './Card';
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
    runs?: (WorkflowRun | GraphQLWorkflowRun)[];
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
        return new Date(dateString).toLocaleString();
    };

    // Display limited number of runs if specified
    const displayRuns = limit && runs ? runs.slice(0, limit) : runs;

    if (loading) {
        return <LoadingState message="Loading workflow runs..." />;
    }

    if (error) {
        return (
            <Card variant="default">
                <p className="error-state">Error loading workflow runs: {error.message}</p>
            </Card>
        );
    }

    if (!displayRuns || displayRuns.length === 0) {
        return (
            <Card variant="default">
                <p className="empty-state">No runs found for this workflow</p>
            </Card>
        );
    }

    return (
        <div className="runs-list">
            {displayRuns.map((run) => (
                <Link
                    href={`/workflows/${workflowId}/runs/${run.id}`}
                    key={run.id}
                    style={{ textDecoration: 'none' }}
                >
                    <Card variant="default" className="run-card">
                        <div className="run-info">
                            <div className="run-header">
                                <h3>Run #{run.id}</h3>
                                <StatusBadge status={run.status as any} />
                            </div>
                            <div className="run-details">
                                <span>Started: {formatDate(run.startedAt)}</span>
                                {run.completedAt && (
                                    <span>Completed: {formatDate(run.completedAt)}</span>
                                )}
                                <span>Duration: {calculateDuration(run.startedAt, run.completedAt || undefined)}</span>
                            </div>
                        </div>
                    </Card>
                </Link>
            ))}
        </div>
    );
};

export default WorkflowRunsList;