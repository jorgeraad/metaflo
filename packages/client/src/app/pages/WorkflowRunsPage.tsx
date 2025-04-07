"use client";

import React, { useState } from 'react';
import PageLayout from '../components/PageLayout';
import { Input, Select } from '../components/FormControls';
import WorkflowRunsList from '../components/WorkflowRunsList';
import RefreshButton from '../components/RefreshButton';
import Breadcrumb from '../components/Breadcrumb';
import './WorkflowRunsPage.css';
import { TaskStatus, useGetWorkflowRunsQuery, useGetWorkflowQuery } from '../generated/graphql';

type WorkflowRunsParams = {
    workflowId: string;
};

const WorkflowRunsPage = ({ params }: { params: WorkflowRunsParams }) => {
    const workflowId = params.workflowId;
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [status, setStatus] = useState<TaskStatus | ''>('');

    const statusOptions = [
        { value: '', label: 'All Statuses' },
        { value: TaskStatus.Running, label: 'Running' },
        { value: TaskStatus.Completed, label: 'Completed' },
        { value: TaskStatus.Failed, label: 'Failed' }
    ];

    const { data: workflowData } = useGetWorkflowQuery({
        variables: { id: workflowId }
    });

    const { loading, error, data, refetch } = useGetWorkflowRunsQuery({
        variables: {
            workflowId,
            status: status || undefined,
            startDate: startDate || undefined,
            endDate: endDate || undefined
        }
    });

    const handleRefresh = async () => {
        await refetch();
    };

    const breadcrumbItems = [
        { label: 'Workflows', href: '/workflows' },
        { label: workflowData?.workflow?.name || `Workflow #${workflowId}`, href: `/workflows/${workflowId}` },
        { label: 'Runs' }
    ];

    return (
        <PageLayout>
            <div className="create-workflow-page">
                <Breadcrumb items={breadcrumbItems} />
                
                <div className="page-header">
                    <h1>Runs - {workflowData?.workflow?.name || `Workflow #${workflowId}`}</h1>
                    <div className="workflow-actions">
                        <RefreshButton onRefresh={handleRefresh} label="Refresh Data" />
                    </div>
                </div>

                <div className="filters-bar">
                    <div className="filter-item">
                        <label htmlFor="start-date">Start Date</label>
                        <Input
                            id="start-date"
                            type="date"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                        />
                    </div>
                    <div className="filter-item">
                        <label htmlFor="end-date">End Date</label>
                        <Input
                            id="end-date"
                            type="date"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                        />
                    </div>
                    <div className="filter-item">
                        <label htmlFor="status">Status</label>
                        <Select
                            id="status"
                            value={status}
                            options={statusOptions}
                            onChange={(e) => setStatus(e.target.value as TaskStatus | '')}
                        />
                    </div>
                </div>

                <div className="runs-list-section">
                    <WorkflowRunsList
                        workflowId={workflowId}
                        runs={data?.workflowRuns as any}
                        loading={loading}
                        error={error}
                    />
                </div>
            </div>
        </PageLayout>
    );
};

export default WorkflowRunsPage;