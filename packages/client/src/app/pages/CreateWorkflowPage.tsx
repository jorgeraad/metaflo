"use client";

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import PageLayout from '../components/PageLayout';
import WorkflowForm from '../components/WorkflowForm';
import { workflowService } from '../services/workflowService';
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
        <PageLayout
            title="Create New Workflow"
            subtitle="Design your AI workflow with our intuitive builder"
        >
            <WorkflowForm
                name={name}
                description={description}
                jsonConfig={jsonConfig}
                editorMode={editorMode}
                saving={saving}
                onNameChange={setName}
                onDescriptionChange={setDescription}
                onJsonConfigChange={setJsonConfig}
                onEditorModeChange={setEditorMode}
                onSave={handleSave}
                onCancel={handleCancel}
            />
        </PageLayout>
    );
};

export default CreateWorkflowPage;