import { FC, useState } from 'react';
import React from 'react';
import { useNavigate } from 'react-router-dom';
import PageLayout from '../components/PageLayout';
import Button from '../components/Button';
import { Input, TextArea, Select } from '../components/FormControls';
import Card from '../components/Card';
import { workflowService } from '../services/workflowService';

const CreateWorkflowPage: FC = () => {
    const navigate = useNavigate();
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

    const editorOptions = [
        { value: 'visual', label: 'Visual Editor' },
        { value: 'json', label: 'JSON' }
    ];

    const handleSave = async () => {
        if (!name) {
            // Show error - could add proper form validation here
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
                workflowJson: baseJson,
            });

            navigate(`/workflows/${workflow.id}`);
        } catch (error) {
            console.error('Failed to save workflow:', error);
            alert('Failed to save workflow. Please check the console for details.');
        } finally {
            setSaving(false);
        }
    };

    const handleCancel = () => {
        navigate('/workflows');
    };

    return (
        <PageLayout
            title="Create New Workflow"
            subtitle="Design your AI workflow with our intuitive builder"
        >
            <div className="workflow-builder">
                <Card variant="default">
                    <div className="workflow-settings">
                        <Input
                            label="Workflow Name"
                            placeholder="Enter workflow name"
                            required
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                        />
                        <TextArea
                            label="Description"
                            placeholder="Describe what your workflow does"
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                        />
                    </div>
                </Card>

                <div className="editor-mode-selector">
                    <Select
                        label="Editor Mode"
                        value={editorMode}
                        options={editorOptions}
                        onChange={(e) => setEditorMode(e.target.value as 'visual' | 'json')}
                    />
                </div>

                <Card variant="default">
                    {editorMode === 'visual' ? (
                        <div className="task-editor">
                            <h2>Tasks</h2>
                            <div className="task-list">
                                {/* Task editor will be implemented here */}
                                <div className="empty-task-list">
                                    <p>Start building your workflow by adding tasks</p>
                                    <Button variant="primary">Add Task</Button>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="json-editor">
                            <h2>Workflow JSON</h2>
                            <TextArea
                                label="Workflow Configuration"
                                value={jsonConfig}
                                onChange={(e) => setJsonConfig(e.target.value)}
                                placeholder="Paste your workflow JSON configuration here"
                                rows={15}
                            />
                        </div>
                    )}
                </Card>

                <div className="action-buttons">
                    <Button
                        variant="primary"
                        size="large"
                        onClick={handleSave}
                        disabled={saving}
                    >
                        {saving ? 'Saving...' : 'Save Workflow'}
                    </Button>
                    <Button
                        variant="secondary"
                        size="large"
                        onClick={handleCancel}
                        disabled={saving}
                    >
                        Cancel
                    </Button>
                </div>
            </div>
        </PageLayout>
    );
};

export default CreateWorkflowPage;