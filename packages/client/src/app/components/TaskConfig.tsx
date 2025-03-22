import React from 'react';
import { motion } from 'framer-motion';
import Card from './Card';
import Button from './Button';
import { Input, Select } from './FormControls';
import './TaskConfig.css';

// Task types available in the system
const TASK_TYPES = [
  { value: 'LLM', label: 'Large Language Model' },
  { value: 'SEARCH', label: 'Search' },
  { value: 'LOOP', label: 'Loop' },
  { value: 'WORKFLOW', label: 'Nested Workflow' }
];

interface TaskConfigProps {
  taskConfig?: any;
  availableReferences?: string[];
  onChange?: (updatedConfig: any) => void;
  onRemove?: () => void;
}

/**
 * Component for configuring a task within a workflow
 * with support for reference-based parameters using $ prefix
 */
const TaskConfig: React.FC<TaskConfigProps> = ({
  taskConfig,
  onChange,
  onRemove
}) => {
  // If not in edit mode or taskConfig is not provided, show placeholder
  if (!taskConfig || !onChange) {
    return (
      <motion.div
        layout
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
      >
        <Card variant="default" className="task-config">
          <div className="visual-editor-placeholder">
            <p>Visual workflow editing is coming soon!</p>
            <p>Please use the JSON editor to configure your workflow.</p>
          </div>
        </Card>
      </motion.div>
    );
  }
  
  const handleTaskIdChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange({
      ...taskConfig,
      id: e.target.value
    });
  };
  
  const handleTaskTypeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onChange({
      ...taskConfig,
      type: e.target.value
    });
  };
  
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
    >
      <Card variant="default" className="task-config">
        <div className="task-header">
          <h3>Task Configuration</h3>
          {onRemove && (
            <Button variant="ghost" onClick={onRemove} className="remove-task-btn">
              Remove Task
            </Button>
          )}
        </div>
        
        <div className="task-basics">
          <Input 
            label="Task ID"
            value={taskConfig.id || ''}
            onChange={handleTaskIdChange}
            required
          />
          
          <Select
            label="Task Type"
            value={taskConfig.type || ''}
            options={TASK_TYPES}
            onChange={handleTaskTypeChange}
            required
          />
        </div>
        
        <div className="task-parameters">
          <h4>Parameters</h4>
          
          {/* For now, just show a JSON editor for task parameters */}
          <div className="visual-editor-placeholder">
            <p>Parameter visual editing is coming soon!</p>
            <p>Currently, use the JSON editor for parameters.</p>
            <p className="text-info">
              Note: References now use the $ prefix format (e.g., $args.inputName, $tasks.taskId.output)
            </p>
          </div>
        </div>
      </Card>
    </motion.div>
  );
};

export default TaskConfig;