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
        id: `workflow-${Date.now()}`,
        inputs: [],
        outputs: [],
        tasks: []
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
            setSaving(true);
            const baseJson = editorMode === 'json' ? JSON.parse(jsonConfig) : {
                id: `workflow-${Date.now()}`,
                inputs: [],
                outputs: [],
                tasks: []
            };

            const workflow = await workflowService.create({
                name,
                description,
                workflowConfig: baseJson,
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