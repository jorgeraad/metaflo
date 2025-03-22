"use client";

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@apollo/client';
import { motion } from 'framer-motion';
import PageLayout from '../components/PageLayout';
import WorkflowForm from '../components/WorkflowForm';
import { GET_WORKFLOW } from '../services/graphql';
import { workflowService } from '../services/workflowService';
import LoadingState from '../components/LoadingState';
import { formatWorkflowConfig } from '../utils/formUtils';
import './EditWorkflowPage.css';

const EditWorkflowPage = ({ workflowId }: { workflowId: string }) => {
    const router = useRouter();
    const [editorMode, setEditorMode] = useState<'visual' | 'json'>('json');
    const [jsonConfig, setJsonConfig] = useState('');
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [saving, setSaving] = useState(false);

    const { loading, error, data } = useQuery(GET_WORKFLOW, {
        variables: { id: workflowId }
    });

    const pageVariants = {
        initial: { opacity: 0, y: 20 },
        animate: { 
            opacity: 1, 
            y: 0,
            transition: { duration: 0.5, ease: [0.25, 0.1, 0.25, 1.0] }
        },
        exit: { 
            opacity: 0, 
            y: -20,
            transition: { duration: 0.3 }
        }
    };

    const contentVariants = {
        initial: { opacity: 0, y: 10 },
        animate: { 
            opacity: 1, 
            y: 0,
            transition: { 
                duration: 0.4,
                delay: 0.2
            }
        }
    };

    useEffect(() => {
        if (data?.workflow) {
            setName(data.workflow.name);
            setDescription(data.workflow.description);
            setJsonConfig(formatWorkflowConfig(data.workflow.workflowConfig));
        }
    }, [data]);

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

    if (loading) return <LoadingState message="Loading workflow..." />;
    if (error) return <div>Error loading workflow</div>;
    if (!data?.workflow) return <div>Workflow not found</div>;

    return (
        <motion.div 
            className="edit-workflow-page"
            variants={pageVariants}
            initial="initial"
            animate="animate"
            exit="exit"
        >
            <motion.div 
                variants={contentVariants}
                className="editor-content"
            >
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
            </motion.div>
        </motion.div>
    );
};

export default EditWorkflowPage;