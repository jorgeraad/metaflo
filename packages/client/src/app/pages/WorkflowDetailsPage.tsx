"use client";

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@apollo/client';
import Prism from 'prismjs';
import PageLayout from '../components/PageLayout';
import Button from '../components/Button';
import Card from '../components/Card';
import LoadingState from '../components/LoadingState';
import WorkflowRunsList from '../components/WorkflowRunsList';
import RefreshButton from '../components/RefreshButton';
import Breadcrumb from '../components/Breadcrumb';
import { GET_WORKFLOW, GET_WORKFLOW_RUNS } from '../services/graphql';
import { FiPlay, FiList, FiEdit, FiCopy, FiCheck } from 'react-icons/fi';
import './WorkflowDetailsPage.css';
import { formatWorkflowConfig } from '../utils/formUtils';

interface RunData {
    status: string;
    startedAt: string;
    completedAt?: string;
    duration?: string;
}

const WorkflowDetailsPage = ({ workflowId }: { workflowId: string }) => {
    const router = useRouter();
    const [copySuccess, setCopySuccess] = useState(false);

    const { loading, error, data } = useQuery(GET_WORKFLOW, {
        variables: { id: workflowId }
    });

    // Fetch recent runs - without polling
    const {
        loading: runsLoading,
        error: runsError,
        data: runsData,
        refetch: refetchRuns
    } = useQuery(GET_WORKFLOW_RUNS, {
        variables: { workflowId }
    });

    useEffect(() => {
        Prism.highlightAll();
    }, [data]);

    useEffect(() => {
        if (copySuccess) {
            const timer = setTimeout(() => {
                setCopySuccess(false);
            }, 2000);
            return () => clearTimeout(timer);
        }
    }, [copySuccess]);

    const handleRun = () => {
        router.push(`/workflows/${workflowId}/run`);
    };

    const handleViewRuns = () => {
        router.push(`/workflows/${workflowId}/runs`);
    };

    const handleEdit = () => {
        router.push(`/workflows/${workflowId}/edit`);
    };

    const handleRefreshRuns = async () => {
        return await refetchRuns();
    };

    const renderConfiguration = () => {
        const workflowConfig = data?.workflow?.workflowConfig;
        const formattedConfig = formatWorkflowConfig(workflowConfig);

        const handleCopy = async () => {
            try {
                await navigator.clipboard.writeText(formattedConfig);
                setCopySuccess(true);
            } catch (err) {
                console.error('Failed to copy text: ', err);
            }
        };

        return (
            <Card variant="default" className="workflow-config-card">
                <div className="card-header">
                    <h3>Workflow Configuration</h3>
                    <Button
                        variant="ghost"
                        size="small"
                        onClick={handleCopy}
                        icon={copySuccess ? <FiCheck /> : <FiCopy />}
                    >
                        {copySuccess ? 'Copied!' : 'Copy JSON'}
                    </Button>
                </div>
                <div className="code-container">
                    <pre>
                        <code className="language-json">{formattedConfig}</code>
                    </pre>
                </div>
            </Card>
        );
    };

    const calculateRunStats = () => {
        if (!runsData || !runsData.workflowRuns) {
            return {
                runCount: 0,
                successCount: 0,
                failureCount: 0,
                successRate: null
            };
        }

        const runs = runsData.workflowRuns;
        const runCount = runs.length;
        const successCount = runs.filter((run: RunData) => run.status === 'COMPLETED').length;
        const failureCount = runs.filter((run: RunData) => run.status === 'FAILED').length;
        const successRate = runCount > 0 ? Math.round((successCount / runCount) * 100) : null;

        return {
            runCount,
            successCount,
            failureCount,
            successRate
        };
    };

    if (loading) return <LoadingState message="Loading workflow details..." />;
    if (error) return <div>Error loading workflow: {error.message}</div>;
    if (!data || !data.workflow) return <div>Workflow not found</div>;

    const { workflow } = data;
    const runStats = calculateRunStats();

    const breadcrumbItems = [
        { label: 'Workflows', href: '/workflows' },
        { label: workflow.name }
    ];

    return (
        <PageLayout>
            <div className="workflow-details-page">
                <Breadcrumb items={breadcrumbItems} />

                <div className="page-header">
                    <h1>{workflow.name}</h1>
                    <div className="workflow-actions">
                        <Button 
                            variant="primary" 
                            size="medium" 
                            onClick={handleRun}
                            icon={<FiPlay />}
                        >
                            Run Workflow
                        </Button>
                        <Button 
                            variant="secondary" 
                            size="medium" 
                            onClick={handleViewRuns}
                            icon={<FiList />}
                        >
                            View Runs
                        </Button>
                        <Button 
                            variant="secondary" 
                            size="medium" 
                            onClick={handleEdit}
                            icon={<FiEdit />}
                        >
                            Edit
                        </Button>
                    </div>
                </div>

                <div className="workflow-stats-grid">
                    <Card variant="default" title="Task Count">
                        <div className="metric-value" data-has-value="true">
                            {workflow.workflowConfig?.tasks?.length || 0}
                        </div>
                        <div className="metric-label">Tasks</div>
                    </Card>
                    <Card variant="default" title="Total Runs">
                        <div className="metric-value" data-has-value="true">
                            {runStats.runCount}
                        </div>
                        <div className="metric-label">Total Runs</div>
                    </Card>
                    <Card variant="default" title="Success Rate">
                        <div className="metric-value" data-has-value={runStats.successRate !== null}>
                            {runStats.successRate !== null ? `${runStats.successRate}%` : 'N/A'}
                        </div>
                        <div className="metric-label">Success Rate</div>
                    </Card>
                </div>

                {renderConfiguration()}

                <div className="recent-runs-section">
                    <div className="section-header">
                        <h3>Recent Runs</h3>
                        <RefreshButton onRefresh={handleRefreshRuns} />
                    </div>
                    {runsLoading ? (
                        <LoadingState message="Loading runs..." />
                    ) : runsError ? (
                        <div className="error-state">Error loading runs: {runsError.message}</div>
                    ) : runsData?.workflowRuns?.length > 0 ? (
                        <WorkflowRunsList 
                            runs={[...runsData.workflowRuns]
                                .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime())
                                .slice(0, 5)} 
                            workflowId={workflowId} 
                        />
                    ) : (
                        <div className="empty-state">
                            No runs found for this workflow. Click &quot;Run Workflow&quot; to start your first run.
                        </div>
                    )}
                </div>
            </div>
        </PageLayout>
    );
};

export default WorkflowDetailsPage;