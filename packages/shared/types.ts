// Common domain types shared between client and server
export enum TaskType {
  LLM = "LLM",
  SEARCH = "SEARCH",
  LOOP = "LOOP",
  WORKFLOW = "WORKFLOW",
  FOR_EACH = "FOR_EACH",
}

export enum TaskStatus {
  PENDING = "PENDING",
  RUNNING = "RUNNING",
  COMPLETED = "COMPLETED",
  FAILED = "FAILED",
}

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

export interface ArgumentDefinition {
  description: string;
}

export interface TaskInputs {
  [parameterName: string]: string | any;
}

export interface ReturnMapping {
  description: string;
  reference: string;
}

// FOR TEST BACKWARD COMPATIBILITY ONLY
export interface TaskInput {
  valueId: string;
  parameterName: string;
  description: string;
}

// FOR TEST BACKWARD COMPATIBILITY ONLY
export interface TaskOutput {
  valueId: string;
  parameterName: string;
  description: string;
}

// FOR TEST BACKWARD COMPATIBILITY ONLY
export interface ParameterMapping {
  valueId: string;
  parameterName: string;
  description: string;
}

/**
 * Configuration for a task within a workflow
 */
export interface TaskConfig {
  /** Unique identifier for the task within the workflow */
  id: string;

  /** Type of task to execute */
  type: TaskType;

  /** Input parameter definitions with reference or value mappings */
  inputs: TaskInputs;

  // FOR TEST BACKWARD COMPATIBILITY ONLY
  outputs?: TaskOutput[];
}

/**
 * Configuration for a workflow
 */
export interface WorkflowConfig {
  /** Unique identifier for the workflow */
  id: string;

  /** Input arguments that the workflow accepts */
  args: Record<string, ArgumentDefinition>;

  /** Task definitions that make up the workflow */
  tasks: TaskConfig[];

  /** Output mappings that define what the workflow returns */
  returns: Record<string, ReturnMapping>;
}
