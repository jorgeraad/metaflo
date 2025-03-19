"use client";

import React, { useState } from 'react';
import PageLayout from '../components/PageLayout';
import Card from '../components/Card';
import { Input, Select } from '../components/FormControls';
import WorkflowRunsList from '../components/WorkflowRunsList';
import RefreshButton from '../components/RefreshButton';
import './WorkflowRunsPage.css';
import { TaskStatus, useGetWorkflowRunsQuery } from '../generated/graphql';

type WorkflowRunsParams = {
    workflowId: string;
};

const WorkflowRunsPage = ({ params }: { params: WorkflowRunsParams }) => {
    const { workflowId } = params;
    const [status, setStatus] = useState<string>('all');
    const [startDate, setStartDate] = useState<string>('');
    const [endDate, setEndDate] = useState<string>('');

    // Convert string status to RunStatus enum
    const getStatusEnum = (statusStr: string): TaskStatus | undefined => {
        if (statusStr === 'all') return undefined;
        if (statusStr === 'pending') return TaskStatus.Pending;
        if (statusStr === 'completed') return TaskStatus.Completed;
        if (statusStr === 'failed') return TaskStatus.Failed;
        if (statusStr === 'running') return TaskStatus.Running;
        return undefined;
    };

    const { loading, error, data, refetch } = useGetWorkflowRunsQuery({
        variables: {
            workflowId,
            status: getStatusEnum(status),
            startDate: startDate || undefined,
            endDate: endDate || undefined
        }
    });

    const handleRefresh = async () => {
        return await refetch();
    };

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
            actions={
                <div className="list-actions">
                    <RefreshButton onRefresh={handleRefresh} label="Refresh Data" />
                </div>
            }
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