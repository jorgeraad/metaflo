import { 
  TaskType, 
  TaskInputs,
  ArgumentDefinition,
  ReturnMapping
} from './types';

/**
 * Configuration for a task within a workflow using reference-based parameters
 */
export interface TaskConfigNew {
  /** Unique identifier for the task within the workflow */
  id: string;
  
  /** Type of task to execute */
  type: TaskType;
  
  /** Input parameter definitions with reference or value mappings */
  inputs: TaskInputs;
}

/**
 * Configuration for a workflow using reference-based parameters
 */
export interface WorkflowConfigNew {
  /** Unique identifier for the workflow */
  id: string;
  
  /** Input arguments that the workflow accepts */
  args: Record<string, ArgumentDefinition>;
  
  /** Task definitions that make up the workflow */
  tasks: TaskConfigNew[];
  
  /** Output mappings that define what the workflow returns */
  returns: Record<string, ReturnMapping>;
}

/**
 * Workflow definition using reference-based parameters
 */
export interface WorkflowNew {
  /** Unique identifier for the workflow in the system */
  id: string;
  
  /** Display name of the workflow */
  name: string;
  
  /** Description of what the workflow does */
  description: string;
  
  /** Configuration defining the workflow structure and behavior */
  workflowConfig: WorkflowConfigNew;
  
  /** Timestamp of when the workflow was last executed */
  lastRun?: string;
  
  /** Timestamp of when the workflow was created */
  createdAt: string;
  
  /** Timestamp of when the workflow was last updated */
  updatedAt: string;
}