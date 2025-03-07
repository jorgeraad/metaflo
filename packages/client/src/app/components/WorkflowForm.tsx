import { FC } from 'react';
import React from 'react';
import Card from './Card';
import Button from './Button';
import { Input, TextArea, Select } from './FormControls';
import './WorkflowForm.css';

interface WorkflowFormProps {
    name: string;
    description: string;
    jsonConfig: string;
    editorMode: 'visual' | 'json';
    saving: boolean;
    onNameChange: (value: string) => void;
    onDescriptionChange: (value: string) => void;
    onJsonConfigChange: (value: string) => void;
    onEditorModeChange: (mode: 'visual' | 'json') => void;
    onSave: () => void;
    onCancel: () => void;
}

const WorkflowForm: FC<WorkflowFormProps> = ({
    name,
    description,
    jsonConfig,
    editorMode,
    saving,
    onNameChange,
    onDescriptionChange,
    onJsonConfigChange,
    onEditorModeChange,
    onSave,
    onCancel,
}) => {
    const editorOptions = [
        { value: 'visual', label: 'Visual Editor' },
        { value: 'json', label: 'JSON' }
    ];

    return (
        <div className="workflow-builder">
            <Card variant="default">
                <div className="workflow-settings">
                    <Input
                        label="Workflow Name"
                        placeholder="Enter workflow name"
                        required
                        value={name}
                        onChange={(e) => onNameChange(e.target.value)}
                    />
                    <TextArea
                        label="Description"
                        placeholder="Describe what your workflow does"
                        value={description}
                        onChange={(e) => onDescriptionChange(e.target.value)}
                    />
                </div>
            </Card>

            <div className="editor-mode-selector">
                <Select
                    label="Editor Mode"
                    value={editorMode}
                    options={editorOptions}
                    onChange={(e) => onEditorModeChange(e.target.value as 'visual' | 'json')}
                />
            </div>

            <Card variant="default">
                {editorMode === 'visual' ? (
                    <div className="task-editor">
                        <h2>Tasks</h2>
                        <div className="task-list">
                            <div className="empty-task-list">
                                <p>Configure your workflow tasks</p>
                                <Button variant="primary">Add Task</Button>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="json-editor">
                        <h2>Workflow JSON</h2>
                        <TextArea
                            label="Workflow Configuration"
                            value={(jsonConfig)}
                            onChange={(e) => onJsonConfigChange(e.target.value)}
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
                    onClick={onSave}
                    disabled={saving}
                >
                    {saving ? 'Saving...' : 'Save Changes'}
                </Button>
                <Button
                    variant="secondary"
                    size="large"
                    onClick={onCancel}
                    disabled={saving}
                >
                    Cancel
                </Button>
            </div>
        </div>
    );
};

export default WorkflowForm;