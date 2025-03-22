// Common domain types shared between client and server
import {
  ParameterMapping,
  Task as TaskConfig,
  Workflow as WorkflowConfigZod,
} from "../server/src/workflows/validation/workflow_schema";

export enum TaskType {
  LLM = "LLM",
  SEARCH = "SEARCH",
  LOOP = "LOOP",
  WORKFLOW = "WORKFLOW",
}

export enum TaskStatus {
  PENDING = "PENDING",
  RUNNING = "RUNNING",
  COMPLETED = "COMPLETED",
  FAILED = "FAILED",
}

// Re-export Zod-generated types
export type { ParameterMapping, TaskConfig };

// Define WorkflowConfig using Zod-generated type
export type WorkflowConfig = WorkflowConfigZod;

export interface Workflow {
  id: string;
  name: string;
  description: string;
  workflowConfig: WorkflowConfig;
  lastRun?: string;
  createdAt: string;
  updatedAt: string;
}

// Consolidated TaskRun type that replaces both TaskRun and WorkflowRun
export interface TaskRun {
  id: string;
  taskId: string;
  taskType: TaskType;
  status: TaskStatus;

  // Timing (optional for pending tasks)
  startedAt?: string;
  completedAt?: string;

  // Results
  output?: any;
  error?: string;

  // Hierarchy references
  parentTaskRunId?: string; // null for root workflow tasks
  rootTaskRunId: string; // references the top-level task run (self-reference for root tasks)
}

export interface UpdateWorkflowInput {
  name?: string;
  description?: string;
  workflowConfig?: WorkflowConfig;
}

export interface ValueMetadata {
  id: string;
  description: string;
}

export interface Value<T = any> {
  metadata: ValueMetadata;
  value: T;
}

export type WorkflowInputs = Record<string, Value>;

// New reference-based parameter system types
export interface ParameterReference {
  type: 'reference';
  reference: string;
}

export interface ParameterValue {
  type: 'value';
  value: any;
}

export type ParameterInput = ParameterReference | ParameterValue;

export interface ArgumentDefinition {
  description: string;
}

export interface TaskInputs {
  [parameterName: string]: ParameterInput;
}

export interface ReturnMapping {
  description: string;
  reference: string;
}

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
