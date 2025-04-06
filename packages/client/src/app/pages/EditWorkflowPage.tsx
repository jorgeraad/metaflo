"use client";

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@apollo/client';
import PageLayout from '../components/PageLayout';
import { workflowService } from '../services/workflowService';
import { FiSave, FiX, FiCopy, FiCheck } from 'react-icons/fi';
import Button from '../components/Button';
import Card from '../components/Card';
import LoadingState from '../components/LoadingState';
import { formatWorkflowConfig } from '../utils/formUtils';
import { GET_WORKFLOW } from '../services/graphql';
import './EditWorkflowPage.css';

const EditWorkflowPage = ({ workflowId }: { workflowId: string }) => {
    const router = useRouter();
    const [editorMode, setEditorMode] = useState<'visual' | 'json'>('json');
    const [jsonConfig, setJsonConfig] = useState('');
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [saving, setSaving] = useState(false);
    const [copySuccess, setCopySuccess] = useState(false);

    const { loading, error, data } = useQuery(GET_WORKFLOW, {
        variables: { id: workflowId }
    });

    useEffect(() => {
        if (data?.workflow) {
            setName(data.workflow.name);
            setDescription(data.workflow.description);
            setJsonConfig(formatWorkflowConfig(data.workflow.workflowConfig));
        }
    }, [data]);

    useEffect(() => {
        if (copySuccess) {
            const timer = setTimeout(() => {
                setCopySuccess(false);
            }, 2000);
            return () => clearTimeout(timer);
        }
    }, [copySuccess]);

    const handleSave = async () => {
        if (!name) {
            alert('Workflow name is required');
            return;
        }

        try {
            // Parse JSON if in JSON editor mode
            let workflowConfig;
            if (editorMode === 'json') {
                try {
                    workflowConfig = JSON.parse(jsonConfig);
                } catch (err) {
                    alert('Invalid JSON configuration. Please check your syntax.');
                    return;
                }
            } else {
                workflowConfig = data?.workflow?.workflowConfig;
            }
            
            // Validate the workflow configuration format
            const { validateWorkflowConfig } = await import('../utils/formUtils');
            const validationErrors = validateWorkflowConfig(workflowConfig);
            
            if (validationErrors.length > 0) {
                alert(`Workflow configuration has errors:\n${validationErrors.join('\n')}`);
                return;
            }
            
            setSaving(true);

            await workflowService.update(workflowId, {
                name,
                description,
                workflowConfig: workflowConfig,
            });

            router.push(`/workflows/${workflowId}`);
        } catch (error) {
            console.error('Failed to save workflow:', error);
            alert('Failed to save workflow. Please check the console for details.');
        } finally {
            setSaving(false);
        }
    };

    const handleCancel = () => {
        router.push(`/workflows/${workflowId}`);
    };

    const handleCopyConfig = async () => {
        try {
            await navigator.clipboard.writeText(jsonConfig);
            setCopySuccess(true);
        } catch (err) {
            console.error('Failed to copy text: ', err);
        }
    };

    if (loading) return <LoadingState message="Loading workflow..." />;
    if (error) return <div>Error loading workflow</div>;
    if (!data?.workflow) return <div>Workflow not found</div>;

    return (
        <PageLayout>
            <div className="create-workflow-page">
                <div className="page-header">
                    <h1>Edit Workflow</h1>
                    <div className="workflow-actions">
                        <Button 
                            variant="primary" 
                            size="medium" 
                            onClick={handleSave}
                            icon={<FiSave />}
                            disabled={saving}
                        >
                            {saving ? 'Saving...' : 'Save Changes'}
                        </Button>
                        <Button 
                            variant="secondary" 
                            size="medium" 
                            onClick={handleCancel}
                            icon={<FiX />}
                        >
                            Cancel
                        </Button>
                    </div>
                </div>

                <p className="workflow-description">Modify your workflow configuration</p>

                <Card variant="default">
                    <div className="form-section">
                        <h2>Details</h2>
                        <div className="form-field">
                            <label htmlFor="workflow-name">Workflow Name</label>
                            <input
                                id="workflow-name"
                                type="text"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder="Enter workflow name"
                            />
                        </div>
                        <div className="form-field">
                            <label htmlFor="workflow-description">Description</label>
                            <textarea
                                id="workflow-description"
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                placeholder="Describe what your workflow does"
                            />
                        </div>
                    </div>
                </Card>

                <Card variant="default" className="workflow-config-card">
                    <div className="card-header">
                        <h3>Workflow Configuration</h3>
                        <Button
                            variant="ghost"
                            size="small"
                            onClick={handleCopyConfig}
                            icon={copySuccess ? <FiCheck /> : <FiCopy />}
                        >
                            {copySuccess ? 'Copied!' : 'Copy JSON'}
                        </Button>
                    </div>
                    <div className="code-container">
                        <textarea
                            className="json-editor"
                            value={jsonConfig}
                            onChange={(e) => setJsonConfig(e.target.value)}
                            spellCheck={false}
                            rows={15}
                        />
                    </div>
                </Card>
            </div>
        </PageLayout>
    );
};

export default EditWorkflowPage;