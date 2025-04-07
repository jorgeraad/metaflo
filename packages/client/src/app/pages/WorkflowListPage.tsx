"use client";

import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@apollo/client';
import { GET_WORKFLOWS } from '../services/graphql';
import Button from '../components/Button';
import Card from '../components/Card';
import { Input } from '../components/FormControls';
import LoadingState from '../components/LoadingState';
import { FiBox, FiSearch } from 'react-icons/fi';
import PageLayout from '../components/PageLayout';
import './WorkflowListPage.css';

const WorkflowListPage = () => {
    const { loading, error, data } = useQuery(GET_WORKFLOWS);
    const [searchTerm, setSearchTerm] = useState('');

    const renderWorkflowCard = (workflow: { id: string; name: string; description: string; }) => {
        return (
            <div className="workflow-grid-item" key={workflow.id}>
                <Link href={`/workflows/${workflow.id}`} style={{ textDecoration: 'none' }}>
                    <Card
                        variant="workflow"
                        title={workflow.name}
                        icon={<FiBox />}
                    >
                        <p className="workflow-description">{workflow.description}</p>
                    </Card>
                </Link>
            </div>
        );
    };

    const filteredWorkflows = data?.workflows
        ? data.workflows
            .filter((w: any) => 
                w.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                w.description.toLowerCase().includes(searchTerm.toLowerCase())
            )
            .sort((a: any, b: any) => a.name.localeCompare(b.name))
        : [];

    return (
        <PageLayout>
            <div className="workflow-list-page">
                <div className="page-header">
                    <h1>Your Workflows</h1>
                    <Button 
                        variant="primary" 
                        size="medium" 
                        onClick={() => window.location.href = '/workflows/create'}
                    >
                        Create Workflow
                    </Button>
                </div>
                
                <div className="workflow-controls">
                    <div className="search-container">
                        <Input
                            type="search"
                            placeholder="Search workflows..."
                            className="workflow-search"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                        <button className="search-icon" type="button" aria-label="Search">
                            <FiSearch size={16} />
                        </button>
                    </div>
                </div>
                
                <div className="workflow-section">
                    {loading ? (
                        <LoadingState message="Loading workflows..." />
                    ) : error ? (
                        <Card variant="default">
                            <p className="error-state">Error loading workflows. Please try again later.</p>
                        </Card>
                    ) : filteredWorkflows.length > 0 ? (
                        <div className="workflow-grid">
                            {filteredWorkflows.map(renderWorkflowCard)}
                        </div>
                    ) : (
                        <Card variant="default">
                            <p className="empty-state">
                                {searchTerm ? 'No workflows match your search criteria.' : 'No workflows found. Create one to get started!'}
                            </p>
                        </Card>
                    )}
                </div>
            </div>
        </PageLayout>
    );
};

export default WorkflowListPage;