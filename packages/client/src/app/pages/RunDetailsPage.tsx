"use client";

import React from 'react';
import { useQuery } from '@apollo/client';
import { GET_WORKFLOW_RUN } from '../services/graphql';
import PageLayout from '../components/PageLayout';
import Card from '../components/Card';
import LoadingState from '../components/LoadingState';
import Timeline from '../components/Timeline';
import { calculateDuration } from '../utils/formUtils';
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
    output?: any;
    error?: string;
    tasks?: TaskRun[];
    children?: TaskRun[];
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

    // Format JSON output for better display
    const formatOutput = (output: any) => {
        try {
            // If output is an object, format it as JSON
            if (typeof output === 'object' && output !== null) {
                return JSON.stringify(output, null, 2);
            }
            // Otherwise, return as string
            return String(output);
        } catch (err) {
            return String(output);
        }
    };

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
                        <span>{calculateDuration(workflowRun.startedAt, workflowRun.completedAt || undefined)}</span>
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
                    {workflowRun.tasks && workflowRun.tasks.length > 0 ? (
                        <Timeline events={workflowRun.tasks.map(task => ({
                            id: task.id,
                            title: `Task ${task.taskId}`,
                            status: task.status,
                            timestamp: task.startedAt ? new Date(task.startedAt).toLocaleString() : 'Pending',
                            description: task.error ? (
                                <div className="task-error">
                                    <h4>Error</h4>
                                    <div className="error-content">{task.error}</div>
                                </div>
                            ) : null,
                            details: task.output ? (
                                <div className="task-output">
                                    <h4>Output</h4>
                                    <pre className="output-preview">
                                        {formatOutput(task.output)}
                                    </pre>
                                </div>
                            ) : null
                        }))} />
                    ) : workflowRun.children && workflowRun.children.length > 0 ? (
                        <Timeline events={workflowRun.children.map(task => ({
                            id: task.id,
                            title: `Task ${task.taskId}`,
                            status: task.status,
                            timestamp: task.startedAt ? new Date(task.startedAt).toLocaleString() : 'Pending',
                            description: task.error ? (
                                <div className="task-error">
                                    <h4>Error</h4>
                                    <div className="error-content">{task.error}</div>
                                </div>
                            ) : null,
                            details: task.output ? (
                                <div className="task-output">
                                    <h4>Output</h4>
                                    <pre className="output-preview">
                                        {formatOutput(task.output)}
                                    </pre>
                                </div>
                            ) : null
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