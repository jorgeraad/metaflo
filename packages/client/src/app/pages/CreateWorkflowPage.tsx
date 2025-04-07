"use client";

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import PageLayout from '../components/PageLayout';
import { workflowService } from '../services/workflowService';
import { FiSave, FiX } from 'react-icons/fi';
import Button from '../components/Button';
import Card from '../components/Card';
import WorkflowConfigEditor from '../components/WorkflowConfigEditor';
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

                <WorkflowConfigEditor
                    jsonConfig={jsonConfig}
                    onChange={setJsonConfig}
                    editorMode={editorMode}
                />
            </div>
        </PageLayout>
    );
};

export default CreateWorkflowPage;