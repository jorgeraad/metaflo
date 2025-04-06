"use client";

import React, { useState } from 'react';
import { useQuery } from '@apollo/client';
import { GET_WORKFLOW_RUN, GET_WORKFLOW } from '../services/graphql';
import PageLayout from '../components/PageLayout';
import Card from '../components/Card';
import LoadingState from '../components/LoadingState';
import TreeView, { TreeNode } from '../components/TreeView';
import Breadcrumb from '../components/Breadcrumb';
import StatusBadge from '../components/StatusBadge';
import { calculateDuration } from '../utils/formUtils';
import { TaskStatus } from '../types';
import Link from 'next/link';
import './RunDetailsPage.css';
import { FiChevronLeft, FiChevronRight } from 'react-icons/fi';

interface TaskRun {
    id: string;
    taskId: string;
    status: TaskStatus;
    startedAt?: string;
    completedAt?: string;
    output?: any;
    error?: string;
    children?: TaskRun[];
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
    const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
    const [isPanelExpanded, setIsPanelExpanded] = useState(true);
    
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

    const getStatusType = (status: string): 'running' | 'completed' | 'failed' => {
        return status.toLowerCase() as 'running' | 'completed' | 'failed';
    };

    const formatTime = (timestamp: string | undefined): string => {
        if (!timestamp) return '';
        const date = new Date(timestamp);
        const time = date.toLocaleTimeString('en-US', { 
            hour12: false,
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
        });
        const ms = date.getMilliseconds().toString().padStart(3, '0');
        return `${time}.${ms}`;
    };

    // Convert tasks to tree structure
    const buildTaskTree = (tasks: TaskRun[]): TreeNode[] => {
        const taskMap = new Map<string, TaskRun>();
        const rootTasks: TreeNode[] = [];

        // First pass: create map of all tasks
        tasks.forEach(task => {
            taskMap.set(task.id, task);
        });

        // Second pass: build tree structure
        tasks.forEach(task => {
            const duration = calculateDuration(
                task.startedAt || '',
                task.completedAt || undefined
            );
            const treeNode: TreeNode = {
                id: task.id,
                label: `Task ${task.taskId}`,
                status: getStatusType(task.status),
                duration: duration,
                children: []
            };

            if (task.children?.length) {
                treeNode.children = buildTaskTree(task.children);
            }

            rootTasks.push(treeNode);
        });

        return rootTasks;
    };

    const taskTree = workflowRun.tasks ? buildTaskTree(workflowRun.tasks) : [];

    // Find selected task details
    const selectedTask = workflowRun.tasks?.find(task => task.id === selectedTaskId) ||
                        workflowRun.children?.find(task => task.id === selectedTaskId);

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
                            <StatusBadge status={getStatusType(workflowRun.status)} />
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

                <Card variant="default" className="tasks-card">
                    <div className={`tasks-layout ${isPanelExpanded ? 'expanded' : 'collapsed'}`}>
                        <div className="tasks-sidebar">
                            <div className="trace-header">
                                <h2 className="section-title">TRACE</h2>
                                <button 
                                    className="toggle-panel-button"
                                    onClick={() => setIsPanelExpanded(!isPanelExpanded)}
                                    aria-label={isPanelExpanded ? "Collapse panel" : "Expand panel"}
                                >
                                    {isPanelExpanded ? <FiChevronLeft /> : <FiChevronRight />}
                                </button>
                            </div>
                            <TreeView
                                nodes={taskTree}
                                onNodeSelect={setSelectedTaskId}
                                selectedNodeId={selectedTaskId || undefined}
                            />
                        </div>

                        <div className="tasks-content">
                            {selectedTask ? (
                                <div className="task-details">
                                    <div className="task-header">
                                        <h3>Task {selectedTask.taskId}</h3>
                                        <StatusBadge status={getStatusType(selectedTask.status)} />
                                    </div>
                                    
                                    <div className="task-timing">
                                        <div className="timing-row">
                                            <div className="timing-item">
                                                <label>Start Time</label>
                                                <span>{formatTime(selectedTask.startedAt)}</span>
                                            </div>
                                            <div className="timing-item">
                                                <label>End Time</label>
                                                <span>{formatTime(selectedTask.completedAt)}</span>
                                            </div>
                                            <div className="timing-item">
                                                <label>Duration</label>
                                                <span>{calculateDuration(
                                                    selectedTask.startedAt || '',
                                                    selectedTask.completedAt || undefined
                                                )}</span>
                                            </div>
                                        </div>
                                    </div>

                                    {selectedTask.error && (
                                        <div className="task-error">
                                            <h4>Error</h4>
                                            <div className="error-content">{selectedTask.error}</div>
                                        </div>
                                    )}

                                    {selectedTask.output && (
                                        <div className="task-output">
                                            <h4>Output</h4>
                                            <pre className="output-preview">
                                                {formatOutput(selectedTask.output)}
                                            </pre>
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <div className="empty-state">Select a task to view its details</div>
                            )}
                        </div>
                    </div>
                </Card>
            </div>
        </PageLayout>
    );
};

export default RunDetailsPage;