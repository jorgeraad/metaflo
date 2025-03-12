"use client";

import React, { useState } from 'react';
import PageLayout from '../components/PageLayout';
import Card from '../components/Card';
import { Input, Select } from '../components/FormControls';
import WorkflowRunsList from '../components/WorkflowRunsList';
import './WorkflowRunsPage.css';
import { RunStatus, useGetWorkflowRunsQuery } from '../generated/graphql';

type WorkflowRunsParams = {
    workflowId: string;
};

const WorkflowRunsPage = ({ params }: { params: WorkflowRunsParams }) => {
    const { workflowId } = params;
    const [status, setStatus] = useState<string>('all');
    const [startDate, setStartDate] = useState<string>('');
    const [endDate, setEndDate] = useState<string>('');

    // Convert string status to RunStatus enum
    const getStatusEnum = (statusStr: string): RunStatus | undefined => {
        if (statusStr === 'all') return undefined;
        if (statusStr === 'completed') return RunStatus.Completed;
        if (statusStr === 'failed') return RunStatus.Failed;
        if (statusStr === 'running') return RunStatus.Running;
        return undefined;
    };

    const { loading, error, data } = useGetWorkflowRunsQuery({
        variables: {
            workflowId,
            status: getStatusEnum(status),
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
                runs={data?.workflowRuns as any}
                loading={loading}
                error={error}
            />
        </PageLayout>
    );
};

export default WorkflowRunsPage;