"use client";

import React from 'react';
import { useQuery } from '@apollo/client';
import { GET_WORKFLOW_RUN } from '../services/graphql';
import PageLayout from '../components/PageLayout';
import Card from '../components/Card';
import LoadingState from '../components/LoadingState';
import Timeline from '../components/Timeline';
import { formatDuration } from '../utils/formUtils';
import { TaskStatus } from '../types';
import './RunDetailsPage.css';

interface TaskRun {
    id: string;
    taskId: string;
    status: TaskStatus;
    startedAt?: string;
    completedAt?: string;
    output?: any;
    error?: string;
}

interface WorkflowRun {
    id: string;
    workflowId: string;
    status: 'RUNNING' | 'COMPLETED' | 'FAILED';
    startedAt: string;
    completedAt?: string;
    duration?: string;
    output?: any;
    error?: string;
    tasks: TaskRun[];
}

type RunDetailsParams = {
    workflowId: string;
    runId: string;
};

const RunDetailsPage = ({ params }: { params: RunDetailsParams }) => {
    const { workflowId, runId } = params;
    const { loading, error, data } = useQuery<{ workflowRun: WorkflowRun }>(GET_WORKFLOW_RUN, {
        variables: { workflowId, runId }
    });

    if (loading) return <LoadingState message="Loading run details..." />;
    if (error) return <div>Error loading run details</div>;
    if (!data?.workflowRun) return <div>Run not found</div>;

    const { workflowRun } = data;

    return (
        <PageLayout
            title={`Run #${runId}`}
            subtitle={`Workflow #${workflowId}`}
        >
            <Card variant="default">
                <div className="run-info-grid">
                    <div className="info-item">
                        <label>Status</label>
                        <span className={`status-badge status-${workflowRun.status.toLowerCase()}`}>
                            {workflowRun.status}
                        </span>
                    </div>
                    <div className="info-item">
                        <label>Duration</label>
                        <span>{workflowRun.duration ? formatDuration(workflowRun.duration) : 'In Progress'}</span>
                    </div>
                    <div className="info-item">
                        <label>Started At</label>
                        <span>{new Date(workflowRun.startedAt).toLocaleString()}</span>
                    </div>
                    {workflowRun.completedAt && (
                        <div className="info-item">
                            <label>Completed At</label>
                            <span>{new Date(workflowRun.completedAt).toLocaleString()}</span>
                        </div>
                    )}
                </div>
            </Card>

            <Card variant="default">
                <h2 className="section-title">Execution Timeline</h2>
                <div className="timeline-events">
                    {workflowRun.tasks.length > 0 ? (
                        <Timeline events={workflowRun.tasks.map(task => ({
                            id: task.id,
                            title: `Task ${task.taskId}`,
                            status: task.status,
                            timestamp: task.startedAt || 'Pending',
                            description: task.error,
                            details: task.output && (
                                <pre className="output-preview">
                                    {JSON.stringify(task.output, null, 2)}
                                </pre>
                            )
                        }))} />
                    ) : (
                        <p className="empty-state">No tasks executed yet</p>
                    )}
                </div>
            </Card>
        </PageLayout>
    );
};

export default RunDetailsPage;