"use client";

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import PageLayout from '../components/PageLayout';
import { workflowService } from '../services/workflowService';
import { FiSave, FiX, FiCopy, FiCheck } from 'react-icons/fi';
import Button from '../components/Button';
import Card from '../components/Card';
import './CreateWorkflowPage.css';

const CreateWorkflowPage = () => {
    const router = useRouter();
    const [editorMode, setEditorMode] = useState<'visual' | 'json'>('json');
    const [jsonConfig, setJsonConfig] = useState(JSON.stringify({
        id: `workflow_${Date.now()}`,
        args: {},
        tasks: [],
        returns: {}
    }, null, 2));
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [saving, setSaving] = useState(false);
    const [copySuccess, setCopySuccess] = useState(false);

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
                // Default empty workflow in reference-based format
                workflowConfig = {
                    id: `workflow_${Date.now()}`,
                    args: {},
                    tasks: [],
                    returns: {}
                };
            }
            
            // Validate the workflow configuration format
            const { validateWorkflowConfig } = await import('../utils/formUtils');
            const validationErrors = validateWorkflowConfig(workflowConfig);
            
            if (validationErrors.length > 0) {
                alert(`Workflow configuration has errors:\n${validationErrors.join('\n')}`);
                return;
            }
            
            setSaving(true);

            const workflow = await workflowService.create({
                name,
                description,
                workflowConfig: workflowConfig,
            });

            router.push(`/workflows/${workflow.id}`);
        } catch (error) {
            console.error('Failed to save workflow:', error);
            alert('Failed to save workflow. Please check the console for details.');
        } finally {
            setSaving(false);
        }
    };

    const handleCancel = () => {
        router.push('/workflows');
    };

    const handleCopyConfig = async () => {
        try {
            await navigator.clipboard.writeText(jsonConfig);
            setCopySuccess(true);
        } catch (err) {
            console.error('Failed to copy text: ', err);
        }
    };

    return (
        <PageLayout>
            <div className="create-workflow-page">
                <div className="page-header">
                    <h1>Create New Workflow</h1>
                    <div className="workflow-actions">
                        <Button 
                            variant="primary" 
                            size="medium" 
                            onClick={handleSave}
                            icon={<FiSave />}
                            disabled={saving}
                        >
                            {saving ? 'Saving...' : 'Save Workflow'}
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

                <p className="workflow-description">Design your AI workflow with our intuitive builder</p>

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

export default CreateWorkflowPage;