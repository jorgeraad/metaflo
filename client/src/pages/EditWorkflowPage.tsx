import { FC, useState } from 'react';
import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@apollo/client';
import PageLayout from '../components/PageLayout';
import WorkflowForm from '../components/WorkflowForm';
import { GET_WORKFLOW } from '../services/graphql';
import { workflowService } from '../services/workflowService';
import LoadingState from '../components/LoadingState';
import { formatWorkflowConfig } from '../utils/formUtils';

type EditWorkflowParams = {
    [key: string]: string | undefined;
    workflowId: string;
};

const EditWorkflowPage: FC = () => {
    const { workflowId } = useParams() as EditWorkflowParams;
    const navigate = useNavigate();
    const [editorMode, setEditorMode] = useState<'visual' | 'json'>('json');
    const [jsonConfig, setJsonConfig] = useState('');
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [saving, setSaving] = useState(false);

    const { loading, error, data } = useQuery(GET_WORKFLOW, {
        variables: { id: workflowId },
        onCompleted: (data) => {
            setName(data.workflow.name);
            setDescription(data.workflow.description);
            setJsonConfig(formatWorkflowConfig(data.workflow.workflowConfig));
        }
    });

    const handleSave = async () => {
        if (!name) {
            alert('Workflow name is required');
            return;
        }

        try {
            setSaving(true);
            const baseJson = editorMode === 'json' ? JSON.parse(jsonConfig) : data?.workflow?.workflowConfig;

            await workflowService.update(workflowId, {
                name,
                description,
                workflowConfig: baseJson,
            });

            navigate(`/workflows/${workflowId}`);
        } catch (error) {
            console.error('Failed to save workflow:', error);
            alert('Failed to save workflow. Please check the console for details.');
        } finally {
            setSaving(false);
        }
    };

    const handleCancel = () => {
        navigate(`/workflows/${workflowId}`);
    };

    if (loading) return <LoadingState message="Loading workflow..." />;
    if (error) return <div>Error loading workflow</div>;
    if (!data?.workflow) return <div>Workflow not found</div>;

    return (
        <PageLayout
            title={`Edit Workflow: ${data.workflow.name}`}
            subtitle="Modify your workflow configuration"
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

export default EditWorkflowPage;