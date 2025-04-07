"use client";

import React, { useState, useEffect } from 'react';
import { FiCopy, FiCheck } from 'react-icons/fi';
import { RiSparklingFill } from 'react-icons/ri';
import Button from './Button';
import Card from './Card';
import AiWorkflowAssistant from './AiWorkflowAssistant';
import './WorkflowConfigEditor.css';

interface WorkflowConfigEditorProps {
    jsonConfig: string;
    onChange: (newConfig: string) => void;
    editorMode?: 'visual' | 'json';
}

const WorkflowConfigEditor: React.FC<WorkflowConfigEditorProps> = ({
    jsonConfig,
    onChange,
    editorMode = 'json'
}) => {
    const [copySuccess, setCopySuccess] = useState(false);
    const [showAiSidebar, setShowAiSidebar] = useState(false);

    useEffect(() => {
        if (copySuccess) {
            const timer = setTimeout(() => {
                setCopySuccess(false);
            }, 2000);
            return () => clearTimeout(timer);
        }
    }, [copySuccess]);

    const handleCopyConfig = async () => {
        try {
            await navigator.clipboard.writeText(jsonConfig);
            setCopySuccess(true);
        } catch (err) {
            console.error('Failed to copy text: ', err);
        }
    };

    return (
        <div className="workflow-config-editor">
            <Card variant="default" className="workflow-config-card">
                <div className="card-header">
                    <div className="card-header-left">
                        <h3>Workflow Configuration</h3>
                        <Button
                            variant="primary"
                            size="small"
                            onClick={() => setShowAiSidebar(true)}
                            icon={<RiSparklingFill />}
                            className="ai-help-button"
                        >
                            Help me create
                        </Button>
                    </div>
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
                        onChange={(e) => onChange(e.target.value)}
                        spellCheck={false}
                        rows={15}
                    />
                </div>
            </Card>
            
            <AiWorkflowAssistant
                isOpen={showAiSidebar}
                onClose={() => setShowAiSidebar(false)}
            />
        </div>
    );
};

export default WorkflowConfigEditor; 