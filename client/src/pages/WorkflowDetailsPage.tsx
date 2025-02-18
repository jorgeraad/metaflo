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
import { GET_WORKFLOW } from '../services/graphql';
import './WorkflowDetailsPage.css';

type WorkflowDetailsParams = {
    [key: string]: string | undefined;
    workflowId: string;
};

const WorkflowDetailsPage: FC = () => {
    const { workflowId } = useParams() as WorkflowDetailsParams;
    const navigate = useNavigate();
    const [copySuccess, setCopySuccess] = useState(false);
    const { loading, error, data } = useQuery(GET_WORKFLOW, {
        variables: { id: workflowId }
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

    const actions = (
        <>
            <Button variant="primary" onClick={handleRun}>Run Workflow</Button>
            <Button variant="secondary">Edit</Button>
            <Button variant="ghost" onClick={handleViewRuns}>View Runs</Button>
        </>
    );

    const renderConfiguration = () => {
        if (loading) return <LoadingState message="Loading workflow configuration..." />;
        if (error) return <p className="error-state">Error loading workflow configuration.</p>;
        if (!data?.workflow?.workflowJson) return <p>No workflow configuration found.</p>;

        const workflowJson = data.workflow.workflowJson;
        const jsonString = JSON.stringify(workflowJson, null, 2);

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
                            <code className="language-json">
                                {jsonString}
                            </code>
                        </pre>
                    </div>
                </Card>
            </div>
        );
    };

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
                            <span className="stat-value">Never</span>
                        </div>
                        <div className="stat-item">
                            <label>Success Rate</label>
                            <span className="stat-value">N/A</span>
                        </div>
                        <div className="stat-item">
                            <label>Average Duration</label>
                            <span className="stat-value">N/A</span>
                        </div>
                        <div className="stat-item">
                            <label>Total Runs</label>
                            <span className="stat-value">0</span>
                        </div>
                    </div>
                </Card>
            </div>

            {renderConfiguration()}

            <Card variant="default">
                <h2 className="section-title">Recent Runs</h2>
                <div className="recent-runs">
                    <p>No recent runs</p>
                </div>
            </Card>
        </PageLayout>
    );
};

export default WorkflowDetailsPage;