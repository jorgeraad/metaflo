import { FC } from 'react';
import React from 'react';
import { Link } from 'react-router-dom';
import PageLayout from '../components/PageLayout';
import Button from '../components/Button';
import Card from '../components/Card';
import { Input } from '../components/FormControls';

const WorkflowListPage: FC = () => {
    // This would come from your data layer in a real app
    const mockWorkflows = [
        { id: '1', name: 'Blog Post Generator', description: 'Generates blog posts from various inputs', lastRun: '2 hours ago' },
        { id: '2', name: 'Code Analyzer', description: 'Analyzes code and provides suggestions', lastRun: '1 day ago' },
    ];

    const renderWorkflowCard = (workflow: typeof mockWorkflows[0]) => (
        <Link to={`/workflows/${workflow.id}`} key={workflow.id} style={{ textDecoration: 'none' }}>
            <Card
                variant="workflow"
                title={workflow.name}
                subtitle={`Last run: ${workflow.lastRun}`}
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
                {mockWorkflows.length > 0 ? (
                    mockWorkflows.map(renderWorkflowCard)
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