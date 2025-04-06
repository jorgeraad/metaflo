"use client";

import React from 'react';
import { useQuery } from '@apollo/client';
import { GET_WORKFLOW_RUN, GET_WORKFLOW } from '../services/graphql';
import PageLayout from '../components/PageLayout';
import Card from '../components/Card';
import LoadingState from '../components/LoadingState';
import Timeline from '../components/Timeline';
import Breadcrumb from '../components/Breadcrumb';
import { calculateDuration } from '../utils/formUtils';
import { TaskStatus } from '../types';
import Link from 'next/link';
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
    
    const { data: workflowData } = useQuery(GET_WORKFLOW, {
        variables: { id: workflowId }
    });

    const { loading, error, data } = useQuery<{ workflowRun: WorkflowRun }>(GET_WORKFLOW_RUN, {
        variables: { workflowId, runId }
    });

    if (loading) return <LoadingState message="Loading run details..." />;
    if (error) {
        return (
            <PageLayout>
                <div className="error-container">
                    <h2>Error Loading Run Details</h2>
                    <p>{error.message}</p>
                    <Link href={`/workflows/${workflowId}/runs`} className="back-link">
                        ← Back to Runs
                    </Link>
                </div>
            </PageLayout>
        );
    }
    if (!data?.workflowRun) {
        return (
            <PageLayout>
                <div className="error-container">
                    <h2>Run Not Found</h2>
                    <p>The requested workflow run could not be found.</p>
                    <Link href={`/workflows/${workflowId}/runs`} className="back-link">
                        ← Back to Runs
                    </Link>
                </div>
            </PageLayout>
        );
    }

    const { workflowRun } = data;
    const workflowName = workflowData?.workflow?.name || `Workflow #${workflowId}`;

    const breadcrumbItems = [
        { label: 'Workflows', href: '/workflows' },
        { label: workflowName, href: `/workflows/${workflowId}` },
        { label: 'Runs', href: `/workflows/${workflowId}/runs` },
        { label: `Run #${runId}` }
    ];

    // Format JSON output for better display
    const formatOutput = (output: any) => {
        try {
            if (typeof output === 'object' && output !== null) {
                return JSON.stringify(output, null, 2);
            }
            return String(output);
        } catch (err) {
            return String(output);
        }
    };

    return (
        <PageLayout>
            <div className="run-details-container">
                <Breadcrumb items={breadcrumbItems} />

                <Card variant="default" className="run-summary-card">
                    <div className="run-header">
                        <div className="run-title">
                            <h1>Run #{runId}</h1>
                            <div className={`status-badge status-${workflowRun.status.toLowerCase()}`}>
                                {workflowRun.status}
                            </div>
                        </div>
                        <Link href={`/workflows/${workflowId}/runs`} className="back-button">
                            ← Back to Runs
                        </Link>
                    </div>

                    <div className="run-info-grid">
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

                <Card variant="default" className="timeline-card">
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
                            <div className="empty-state">No tasks executed yet</div>
                        )}
                    </div>
                </Card>
            </div>
        </PageLayout>
    );
};

export default RunDetailsPage;