import { FC } from 'react';
import React from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@apollo/client';
import PageLayout from '../components/PageLayout';
import Button from '../components/Button';
import Card from '../components/Card';
import LoadingState from '../components/LoadingState';
import { workflowService } from '../services/workflowService';
import { GET_WORKFLOW } from '../services/graphql';

type WorkflowDetailsParams = {
    [key: string]: string | undefined;
    workflowId: string;
};

const WorkflowDetailsPage: FC = () => {
    const { workflowId } = useParams() as WorkflowDetailsParams;
    const { loading, error, data } = useQuery(GET_WORKFLOW, {
        variables: { id: workflowId }
    });

    const handleRun = async () => {
        try {
            await workflowService.runWorkflow(workflowId);
            // Handle success or navigation
        } catch (error) {
            // Handle error
            console.error('Failed to run workflow:', error);
        }
    };

    const actions = (
        <>
            <Button variant="primary" onClick={handleRun}>Run Workflow</Button>
            <Button variant="secondary">Edit</Button>
            <Button variant="ghost">View Runs</Button>
        </>
    );

    const renderConfiguration = () => {
        if (loading) return <LoadingState message="Loading workflow configuration..." />;
        if (error) return <p className="error-state">Error loading workflow configuration.</p>;
        if (!data?.workflow) return <p>Workflow not found.</p>;

        return (
            <pre className="workflow-json">
                {JSON.stringify(data.workflow.workflowJson, null, 2)}
            </pre>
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

            <Card variant="default">
                <h2 className="section-title">Configuration</h2>
                <div className="workflow-configuration">
                    {renderConfiguration()}
                </div>
            </Card>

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