import { FC } from 'react';
import React from 'react';
import { useParams } from 'react-router-dom';
import PageLayout from '../components/PageLayout';
import Button from '../components/Button';
import Card from '../components/Card';

type WorkflowDetailsParams = {
    [key: string]: string | undefined;
    workflowId: string;
};

const WorkflowDetailsPage: FC = () => {
    const { workflowId } = useParams() as WorkflowDetailsParams;

    const actions = (
        <>
            <Button variant="primary">Run Workflow</Button>
            <Button variant="secondary">Edit</Button>
            <Button variant="ghost">View Runs</Button>
        </>
    );

    return (
        <PageLayout
            title={`Workflow #${workflowId}`}
            subtitle="View and manage your workflow"
            actions={actions}
        >
            <div className="workflow-stats">
                <Card variant="default">
                    <div className="stats-grid">
                        <div className="stat-item">
                            <label>Status</label>
                            <span className="stat-value">Ready</span>
                        </div>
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
                    </div>
                </Card>
            </div>

            <Card variant="default">
                <h2 className="section-title">Configuration</h2>
                <div className="workflow-configuration">
                    <p>Loading workflow configuration...</p>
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