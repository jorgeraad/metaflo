/**
 * Base event interface for all events in the system.
 */
export enum EventType {
  // Task events
  TASK_STARTED = "TASK_STARTED",
  TASK_COMPLETED = "TASK_COMPLETED",
  TASK_FAILED = "TASK_FAILED",

  // Workflow events
  WORKFLOW_RUN_STARTED = "WORKFLOW_RUN_STARTED",
  WORKFLOW_RUN_COMPLETED = "WORKFLOW_RUN_COMPLETED",
  WORKFLOW_RUN_FAILED = "WORKFLOW_RUN_FAILED",
  WORKFLOW_TASK_READY = "WORKFLOW_TASK_READY",
  WORKFLOW_TASK_COMPLETED = "WORKFLOW_TASK_COMPLETED",
  WORKFLOW_TASK_FAILED = "WORKFLOW_TASK_FAILED",

  // Add other event types here as needed
}

export interface Event {
  /** Unique identifier for the event */
  id: string;

  /** ISO timestamp when the event was created */
  timestamp: string;

  /** Type of the event for routing */
  type: EventType;
}

/**
 * Event emitted when a task is about to start execution.
 */
export interface TaskStartedEvent extends Event {
  type: EventType.TASK_STARTED;

  /** ID of the task that started */
  taskId: string;

  /** ID of the workflow run this task belongs to */
  workflowRunId: string;

  /** Type of the task */
  taskType: string;

  /** Configuration data for the task */
  taskConfig: any;

  /** Optional parent task run ID for nested tasks */
  parentTaskRunId?: string;
}

/**
 * Event emitted when a task has successfully completed.
 */
export interface TaskCompletedEvent extends Event {
  type: EventType.TASK_COMPLETED;

  /** ID of the task that completed */
  taskId: string;

  /** ID of the workflow run this task belongs to */
  workflowRunId: string;

  /** Output data produced by the task */
  output: any;
}

/**
 * Event emitted when a task has failed.
 */
export interface TaskFailedEvent extends Event {
  type: EventType.TASK_FAILED;

  /** ID of the task that failed */
  taskId: string;

  /** ID of the workflow run this task belongs to */
  workflowRunId: string;

  /** Error message or reason for the failure */
  error: string;
}

/**
 * Union type of all task-related events
 */
export type TaskEvent = TaskStartedEvent | TaskCompletedEvent | TaskFailedEvent;

/**
 * Event emitted when a workflow run has started.
 */
export interface WorkflowRunStartedEvent extends Event {
  type: EventType.WORKFLOW_RUN_STARTED;

  /** ID of the workflow run that started */
  workflowRunId: string;

  /** ID of the workflow definition */
  workflowId: string;

  /** Input values for the workflow */
  inputs: any[];
}

/**
 * Event emitted when a workflow run has completed successfully.
 */
export interface WorkflowRunCompletedEvent extends Event {
  type: EventType.WORKFLOW_RUN_COMPLETED;

  /** ID of the workflow run that completed */
  workflowRunId: string;

  /** Output values produced by the workflow */
  outputs: any[];

  /** Duration of the workflow run in milliseconds */
  duration: string;
}

/**
 * Event emitted when a workflow run has failed.
 */
export interface WorkflowRunFailedEvent extends Event {
  type: EventType.WORKFLOW_RUN_FAILED;

  /** ID of the workflow run that failed */
  workflowRunId: string;

  /** Error message or reason for the failure */
  error: string;
}

/**
 * Event emitted when a task is ready to be executed in a workflow.
 */
export interface WorkflowTaskReadyEvent extends Event {
  type: EventType.WORKFLOW_TASK_READY;

  /** ID of the task that is ready to be executed */
  taskId: string;

  /** ID of the workflow run this task belongs to */
  workflowRunId: string;

  /** Type of the task */
  taskType: string;

  /** Optional parent task run ID for nested tasks */
  parentTaskRunId?: string;
}

/**
 * Event emitted when a task in a workflow has completed successfully.
 */
export interface WorkflowTaskCompletedEvent extends Event {
  type: EventType.WORKFLOW_TASK_COMPLETED;

  /** ID of the task that completed */
  taskId: string;

  /** ID of the workflow run this task belongs to */
  workflowRunId: string;

  /** Type of the task */
  taskType: string;

  /** Outputs produced by the task */
  outputs: any[];
}

/**
 * Event emitted when a task in a workflow has failed.
 */
export interface WorkflowTaskFailedEvent extends Event {
  type: EventType.WORKFLOW_TASK_FAILED;

  /** ID of the task that failed */
  taskId: string;

  /** ID of the workflow run this task belongs to */
  workflowRunId: string;

  /** Error message describing the failure */
  error: string;
}

/**
 * Union type of all workflow-related events
 */
export type WorkflowEvent =
  | WorkflowRunStartedEvent
  | WorkflowRunCompletedEvent
  | WorkflowRunFailedEvent
  | WorkflowTaskReadyEvent
  | WorkflowTaskCompletedEvent
  | WorkflowTaskFailedEvent;

/**
 * Union type of all events in the system
 */
export type SystemEvent = TaskEvent | WorkflowEvent;
