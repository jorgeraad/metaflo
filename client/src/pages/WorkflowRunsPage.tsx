import { FC, useState } from 'react';
import React from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@apollo/client';
import { GET_WORKFLOW_RUNS } from '../services/graphql';
import PageLayout from '../components/PageLayout';
import Card from '../components/Card';
import { Input, Select } from '../components/FormControls';
import WorkflowRunsList from '../components/WorkflowRunsList';

type WorkflowRunsParams = {
    [key: string]: string | undefined;
    workflowId: string;
};

const WorkflowRunsPage: FC = () => {
    const { workflowId } = useParams<WorkflowRunsParams>() as WorkflowRunsParams;
    const [status, setStatus] = useState<string>('all');
    const [startDate, setStartDate] = useState<string>('');
    const [endDate, setEndDate] = useState<string>('');

    const { loading, error, data } = useQuery(GET_WORKFLOW_RUNS, {
        variables: {
            workflowId,
            status: status !== 'all' ? status.toUpperCase() : undefined,
            startDate: startDate || undefined,
            endDate: endDate || undefined
        },
        pollInterval: 5000 // Poll every 5 seconds for updates
    });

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
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                        />
                        <Input
                            type="date"
                            label="End Date"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                        />
                        <Select
                            label="Status"
                            value={status}
                            options={statusOptions}
                            onChange={(e) => setStatus(e.target.value)}
                        />
                    </div>
                </div>
            </Card>

            <WorkflowRunsList
                workflowId={workflowId}
                runs={data?.workflowRuns}
                loading={loading}
                error={error}
            />
        </PageLayout>
    );
};

export default WorkflowRunsPage;