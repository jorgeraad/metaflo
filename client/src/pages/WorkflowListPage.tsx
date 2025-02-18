import { FC } from 'react';
import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@apollo/client';
import { GET_WORKFLOWS } from '../services/graphql';
import PageLayout from '../components/PageLayout';
import Button from '../components/Button';
import Card from '../components/Card';
import { Input } from '../components/FormControls';
import LoadingState from '../components/LoadingState';

const WorkflowListPage: FC = () => {
    const { loading, error, data } = useQuery(GET_WORKFLOWS);

    const renderWorkflowCard = (workflow: { id: string; name: string; description: string; lastRun: string }) => (
        <Link to={`/workflows/${workflow.id}`} key={workflow.id} style={{ textDecoration: 'none' }}>
            <Card
                variant="workflow"
                title={workflow.name}
                subtitle={`Last run: ${workflow.lastRun || 'Never'}`}
            >
                <p>{workflow.description}</p>
            </Card>
        </Link>
    );

    return (
        <PageLayout
            title="Your Workflows"
            actions={
                <Button variant="primary" size="medium" onClick={() => window.location.href = '/workflows/create'}>
                    Create Workflow
                </Button>
            }
        >
            <div className="workflow-controls">
                <Input
                    type="search"
                    placeholder="Search workflows..."
                    className="workflow-search"
                />
            </div>
            <div className="workflow-grid">
                {loading ? (
                    <LoadingState message="Loading workflows..." />
                ) : error ? (
                    <Card variant="default">
                        <p className="error-state">Error loading workflows. Please try again later.</p>
                    </Card>
                ) : data?.workflows?.length > 0 ? (
                    data.workflows.map(renderWorkflowCard)
                ) : (
                    <Card variant="default">
                        <p className="empty-state">No workflows found. Create one to get started!</p>
                    </Card>
                )}
            </div>
        </PageLayout>
    );
};

export default WorkflowListPage;