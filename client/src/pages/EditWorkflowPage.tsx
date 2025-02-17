import { FC } from 'react';
import React from 'react';
import { useParams } from 'react-router-dom';
import PageLayout from '../components/PageLayout';
import Button from '../components/Button';
import Card from '../components/Card';
import { Input, TextArea } from '../components/FormControls';

type EditWorkflowParams = {
    [key: string]: string | undefined;
    workflowId: string;
};

const EditWorkflowPage: FC = () => {
    const { workflowId } = useParams() as EditWorkflowParams;

    const actions = (
        <>
            <Button variant="primary" size="large">Save Changes</Button>
            <Button variant="secondary" size="large">Cancel</Button>
        </>
    );

    return (
        <PageLayout
            title={`Edit Workflow #${workflowId}`}
            subtitle="Modify your workflow configuration"
            actions={actions}
        >
            <Card variant="default">
                <div className="workflow-settings">
                    <Input
                        label="Workflow Name"
                        placeholder="Enter workflow name"
                        defaultValue="My Workflow"
                        required
                    />
                    <TextArea
                        label="Description"
                        placeholder="Describe what your workflow does"
                        defaultValue="This workflow processes..."
                    />
                </div>
            </Card>

            <Card variant="default">
                <div className="task-editor">
                    <h2 className="section-title">Tasks</h2>
                    <div className="task-list">
                        {/* Task editor will be implemented here */}
                        <div className="empty-task-list">
                            <p>Configure your workflow tasks</p>
                            <Button variant="primary">Add Task</Button>
                        </div>
                    </div>
                </div>
            </Card>
        </PageLayout>
    );
};

export default EditWorkflowPage;