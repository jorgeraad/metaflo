import { FC } from 'react';
import React from 'react';
import PageLayout from '../components/PageLayout';
import Button from '../components/Button';
import { Input, TextArea } from '../components/FormControls';
import Card from '../components/Card';

const CreateWorkflowPage: FC = () => {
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
                        />
                        <TextArea
                            label="Description"
                            placeholder="Describe what your workflow does"
                        />
                    </div>
                </Card>

                <Card variant="default">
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
                </Card>

                <div className="action-buttons">
                    <Button variant="primary" size="large">Save Workflow</Button>
                    <Button variant="secondary" size="large">Cancel</Button>
                </div>
            </div>
        </PageLayout>
    );
};

export default CreateWorkflowPage;