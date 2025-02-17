import { FC } from 'react';
import React from 'react';
import { useParams } from 'react-router-dom';
import PageLayout from '../components/PageLayout';
import Card from '../components/Card';
import { Input, Select } from '../components/FormControls';

type WorkflowRunsParams = {
    [key: string]: string | undefined;
    workflowId: string;
};

const WorkflowRunsPage: FC = () => {
    const { workflowId } = useParams() as WorkflowRunsParams;

    const statusOptions = [
        { value: 'all', label: 'All Statuses' },
        { value: 'completed', label: 'Completed' },
        { value: 'failed', label: 'Failed' },
        { value: 'running', label: 'Running' }
    ];

    return (
        <PageLayout
            title={`Runs - Workflow #${workflowId}`}
            subtitle="View and analyze workflow execution history"
        >
            <Card variant="default">
                <div className="run-filters">
                    <div className="filter-group">
                        <Input
                            type="date"
                            label="Start Date"
                        />
                        <Input
                            type="date"
                            label="End Date"
                        />
                        <Select
                            label="Status"
                            options={statusOptions}
                        />
                    </div>
                </div>
            </Card>

            <div className="runs-list">
                <Card variant="default">
                    <p className="empty-state">No runs found for this workflow</p>
                </Card>
            </div>
        </PageLayout>
    );
};

export default WorkflowRunsPage;