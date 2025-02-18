import { FC, useState } from 'react';
import React from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@apollo/client';
import { GET_WORKFLOW_RUNS } from '../services/graphql';
import PageLayout from '../components/PageLayout';
import Card from '../components/Card';
import { Input, Select } from '../components/FormControls';
import LoadingState from '../components/LoadingState';
import StatusBadge from '../components/StatusBadge';

type WorkflowRunsParams = {
    workflowId: string;
};

interface WorkflowRun {
    id: string;
    workflowId: string;
    status: 'RUNNING' | 'COMPLETED' | 'FAILED';
    startedAt: string;
    completedAt?: string;
    duration?: string;
}

const WorkflowRunsPage: FC = () => {
    const { workflowId } = useParams<WorkflowRunsParams>();
    const [status, setStatus] = useState<string>('all');
    const [startDate, setStartDate] = useState<string>('');
    const [endDate, setEndDate] = useState<string>('');

    const { loading, error, data } = useQuery(GET_WORKFLOW_RUNS, {
        variables: {
            workflowId,
            status: status !== 'all' ? status.toUpperCase() : undefined,
            startDate: startDate || undefined,
            endDate: endDate || undefined
        },
        pollInterval: 5000 // Poll every 5 seconds for updates
    });

    const statusOptions = [
        { value: 'all', label: 'All Statuses' },
        { value: 'completed', label: 'Completed' },
        { value: 'failed', label: 'Failed' },
        { value: 'running', label: 'Running' }
    ];

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleString();
    };

    const formatDuration = (duration: string) => {
        const ms = parseInt(duration);
        if (isNaN(ms)) return 'N/A';
        const seconds = Math.floor(ms / 1000);
        if (seconds < 60) return `${seconds}s`;
        const minutes = Math.floor(seconds / 60);
        const remainingSeconds = seconds % 60;
        return `${minutes}m ${remainingSeconds}s`;
    };

    return (
        <PageLayout
            title={`Runs - Workflow #${workflowId}`}
            subtitle="View and analyze workflow execution history"
        >
            <Card variant="default">
                <div className="run-filters">
                    <div className="filter-group">
                        <Input
                            type="date"
                            label="Start Date"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                        />
                        <Input
                            type="date"
                            label="End Date"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                        />
                        <Select
                            label="Status"
                            value={status}
                            options={statusOptions}
                            onChange={(e) => setStatus(e.target.value)}
                        />
                    </div>
                </div>
            </Card>

            <div className="runs-list">
                {loading ? (
                    <LoadingState message="Loading workflow runs..." />
                ) : error ? (
                    <Card variant="default">
                        <p className="error-state">Error loading workflow runs: {error.message}</p>
                    </Card>
                ) : data?.workflowRuns?.length > 0 ? (
                    data.workflowRuns.map((run: WorkflowRun) => (
                        <Link
                            to={`/workflows/${workflowId}/runs/${run.id}`}
                            key={run.id}
                            style={{ textDecoration: 'none' }}
                        >
                            <Card variant="default" className="run-card">
                                <div className="run-info">
                                    <div className="run-header">
                                        <h3>Run #{run.id}</h3>
                                        <StatusBadge status={run.status} />
                                    </div>
                                    <div className="run-details">
                                        <span>Started: {formatDate(run.startedAt)}</span>
                                        {run.completedAt && (
                                            <span>Completed: {formatDate(run.completedAt)}</span>
                                        )}
                                        {run.duration && (
                                            <span>Duration: {formatDuration(run.duration)}</span>
                                        )}
                                    </div>
                                </div>
                            </Card>
                        </Link>
                    ))
                ) : (
                    <Card variant="default">
                        <p className="empty-state">No runs found for this workflow</p>
                    </Card>
                )}
            </div>
        </PageLayout>
    );
};

export default WorkflowRunsPage;