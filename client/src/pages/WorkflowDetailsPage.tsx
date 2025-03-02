import { FC, useEffect, useState } from 'react';
import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@apollo/client';
import Prism from 'prismjs';
import 'prismjs/themes/prism-tomorrow.css';
import PageLayout from '../components/PageLayout';
import Button from '../components/Button';
import Card from '../components/Card';
import LoadingState from '../components/LoadingState';
import WorkflowRunsList from '../components/WorkflowRunsList';
import { GET_WORKFLOW, GET_WORKFLOW_RUNS } from '../services/graphql';
import './WorkflowDetailsPage.css';
import { formatWorkflowConfig } from '../utils/formUtils';

type WorkflowDetailsParams = {
    [key: string]: string | undefined;
    workflowId: string;
};

// Define the run type to resolve TypeScript errors
interface RunData {
    status: string;
    startedAt: string;
    completedAt?: string;
    duration?: string;
}

const WorkflowDetailsPage: FC = () => {
    const { workflowId } = useParams() as WorkflowDetailsParams;
    const navigate = useNavigate();
    const [copySuccess, setCopySuccess] = useState(false);
    
    const { loading, error, data } = useQuery(GET_WORKFLOW, {
        variables: { id: workflowId }
    });
    
    // Fetch recent runs
    const { 
        loading: runsLoading, 
        error: runsError, 
        data: runsData 
    } = useQuery(GET_WORKFLOW_RUNS, {
        variables: { workflowId },
        pollInterval: 5000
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
        navigate(`/workflows/${workflowId}/run`);
    };

    const handleViewRuns = () => {
        navigate(`/workflows/${workflowId}/runs`);
    };

    const handleEdit = () => {
        navigate(`/workflows/${workflowId}/edit`);
    };

    const actions = (
        <>
            <Button variant="primary" onClick={handleRun}>Run Workflow</Button>
            <Button variant="secondary" onClick={handleEdit}>Edit</Button>
            <Button variant="ghost" onClick={handleViewRuns}>View Runs</Button>
        </>
    );

    const renderConfiguration = () => {
        if (loading) return <LoadingState message="Loading workflow configuration..." />;
        if (error) return <p className="error-state">Error loading workflow configuration.</p>;
        if (!data?.workflow?.workflowConfig) return <p>No workflow configuration found.</p>;

        const jsonString = formatWorkflowConfig(data.workflow.workflowConfig);

        const handleCopy = async () => {
            try {
                await navigator.clipboard.writeText(jsonString);
                setCopySuccess(true);
            } catch (err) {
                console.error('Failed to copy:', err);
            }
        };

        return (
            <div className="workflow-json-container">
                <Card variant="code">
                    <div className="bg-gray-800 px-4 py-2 flex justify-between items-center border-b border-gray-700">
                        <h3 className="text-gray-200">Workflow Configuration</h3>
                        <Button
                            variant="ghost"
                            onClick={handleCopy}
                            className="relative"
                        >
                            {copySuccess ? 'Copied!' : 'Copy JSON'}
                            {copySuccess && (
                                <div className="absolute -top-8 left-1/2 transform -translate-x-1/2 bg-gray-900 text-white text-xs py-1 px-2 rounded shadow-lg">
                                    Copied!
                                </div>
                            )}
                        </Button>
                    </div>
                    <div className="workflow-json">
                        <pre className="m-0">
                            {jsonString}
                        </pre>
                    </div>
                </Card>
            </div>
        );
    };

    // Calculate stats from runs data
    const calculateRunStats = () => {
        if (!runsData?.workflowRuns?.length) {
            return {
                lastRun: "Never",
                successRate: "N/A",
                avgDuration: "N/A",
                totalRuns: 0
            };
        }

        const runs = runsData.workflowRuns as RunData[];
        const totalRuns = runs.length;
        const completedRuns = runs.filter((run: RunData) => run.status === "COMPLETED");
        const successRate = totalRuns > 0 
            ? `${Math.round((completedRuns.length / totalRuns) * 100)}%` 
            : "N/A";
        
        // Sort runs by start date (newest first)
        const sortedRuns = [...runs].sort((a: RunData, b: RunData) => 
            new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()
        );
        
        const lastRun = sortedRuns.length > 0 
            ? new Date(sortedRuns[0].startedAt).toLocaleString() 
            : "Never";
        
        // Calculate average duration for completed runs
        let avgDuration = "N/A";
        const durations = completedRuns
            .filter((run: RunData) => run.duration)
            .map((run: RunData) => parseInt(run.duration || "0"));
        
        if (durations.length > 0) {
            const avgMs = durations.reduce((sum: number, duration: number) => sum + duration, 0) / durations.length;
            const seconds = Math.floor(avgMs / 1000);
            if (seconds < 60) {
                avgDuration = `${seconds}s`;
            } else {
                const minutes = Math.floor(seconds / 60);
                const remainingSeconds = seconds % 60;
                avgDuration = `${minutes}m ${remainingSeconds}s`;
            }
        }

        return {
            lastRun,
            successRate,
            avgDuration,
            totalRuns
        };
    };

    const stats = calculateRunStats();

    return (
        <PageLayout
            title={data?.workflow?.name || `Workflow #${workflowId}`}
            subtitle="View and manage your workflow"
            actions={actions}
        >
            <div className="workflow-stats">
                <Card variant="default">
                    <div className="stats-grid">
                        <div className="stat-item">
                            <label>Last Run</label>
                            <span className="stat-value">{stats.lastRun}</span>
                        </div>
                        <div className="stat-item">
                            <label>Success Rate</label>
                            <span className="stat-value">{stats.successRate}</span>
                        </div>
                        <div className="stat-item">
                            <label>Average Duration</label>
                            <span className="stat-value">{stats.avgDuration}</span>
                        </div>
                        <div className="stat-item">
                            <label>Total Runs</label>
                            <span className="stat-value">{stats.totalRuns}</span>
                        </div>
                    </div>
                </Card>
            </div>

            {renderConfiguration()}

            <Card variant="default">
                <div className="flex justify-between items-center mb-4">
                    <h2 className="section-title">Recent Runs</h2>
                    {runsData?.workflowRuns?.length > 0 && (
                        <Button variant="ghost" onClick={handleViewRuns}>View All</Button>
                    )}
                </div>
                <WorkflowRunsList
                    workflowId={workflowId}
                    runs={runsData?.workflowRuns}
                    loading={runsLoading}
                    error={runsError}
                    limit={3}
                />
            </Card>
        </PageLayout>
    );
};

export default WorkflowDetailsPage;