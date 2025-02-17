import { FC } from 'react';
import React from 'react';
import { motion } from 'framer-motion';
import { WorkflowTask } from '../types';
import Card from './Card';
import Button from './Button';
import { Input, Select } from './FormControls';

interface TaskConfigProps {
    task: WorkflowTask;
    onUpdate: (updatedTask: WorkflowTask) => void;
    onDelete: (taskId: string) => void;
    availableTasks: string[];
}

const taskTypes = [
    { value: 'llm', label: 'Language Model' },
    { value: 'search', label: 'Search Operation' },
    { value: 'custom', label: 'Custom Task' }
];

const TaskConfig: FC<TaskConfigProps> = ({
    task,
    onUpdate,
    onDelete,
    availableTasks
}) => {
    const handleConfigChange = (key: string, value: any) => {
        onUpdate({
            ...task,
            config: {
                ...task.config,
                [key]: value
            }
        });
    };

    const dependencyOptions = availableTasks
        .filter(id => id !== task.id)
        .map(id => ({ value: id, label: `Task ${id}` }));

    return (
        <motion.div
            layout
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
        >
            <Card variant="default" className="task-config">
                <div className="task-config-header">
                    <Input
                        label="Task Name"
                        value={task.name}
                        onChange={(e) => onUpdate({ ...task, name: e.target.value })}
                        placeholder="Enter task name"
                    />
                    <Button
                        variant="ghost"
                        size="small"
                        onClick={() => onDelete(task.id)}
                    >
                        Remove
                    </Button>
                </div>

                <Select
                    label="Task Type"
                    value={task.type}
                    options={taskTypes}
                    onChange={(e) => onUpdate({ ...task, type: e.target.value as WorkflowTask['type'] })}
                />

                {dependencyOptions.length > 0 && (
                    <Select
                        label="Depends On"
                        value={task.dependsOn[0] || ''}
                        options={[{ value: '', label: 'No Dependencies' }, ...dependencyOptions]}
                        onChange={(e) => onUpdate({
                            ...task,
                            dependsOn: e.target.value ? [e.target.value] : []
                        })}
                    />
                )}

                {task.type === 'llm' && (
                    <div className="llm-config">
                        <Select
                            label="Model"
                            value={task.config.model || ''}
                            options={[
                                { value: 'gpt-4', label: 'GPT-4' },
                                { value: 'gemini-pro', label: 'Gemini Pro' }
                            ]}
                            onChange={(e) => handleConfigChange('model', e.target.value)}
                        />
                        <Input
                            label="System Prompt"
                            value={task.config.systemPrompt || ''}
                            onChange={(e) => handleConfigChange('systemPrompt', e.target.value)}
                            placeholder="Enter system prompt"
                        />
                    </div>
                )}

                {task.type === 'search' && (
                    <div className="search-config">
                        <Input
                            label="Query Template"
                            value={task.config.queryTemplate || ''}
                            onChange={(e) => handleConfigChange('queryTemplate', e.target.value)}
                            placeholder="Enter search query template"
                        />
                        <Input
                            label="Max Results"
                            type="number"
                            value={task.config.maxResults || 10}
                            onChange={(e) => handleConfigChange('maxResults', parseInt(e.target.value))}
                            min={1}
                            max={100}
                        />
                    </div>
                )}

                {task.type === 'custom' && (
                    <div className="custom-config">
                        <Input
                            label="Custom Function"
                            value={task.config.function || ''}
                            onChange={(e) => handleConfigChange('function', e.target.value)}
                            placeholder="Enter custom function name"
                        />
                    </div>
                )}
            </Card>
        </motion.div>
    );
};

export default TaskConfig;