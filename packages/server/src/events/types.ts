/**
 * Base event interface for all events in the system.
 */
export interface Event {
  /** Unique identifier for the event */
  id: string;

  /** ISO timestamp when the event was created */
  timestamp: string;

  /** Type of the event for routing */
  type: string;
}

/**
 * Event emitted when a task is about to start execution.
 */
export interface TaskStartedEvent extends Event {
  type: "TASK_STARTED";

  /** ID of the task that started */
  taskId: string;

  /** ID of the workflow run this task belongs to */
  workflowRunId: string;

  /** Type of the task */
  taskType: string;

  /** Configuration data for the task */
  taskConfig: any;
}

/**
 * Event emitted when a task has successfully completed.
 */
export interface TaskCompletedEvent extends Event {
  type: "TASK_COMPLETED";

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
  type: "TASK_FAILED";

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
  type: "WORKFLOW_RUN_STARTED";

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
  type: "WORKFLOW_RUN_COMPLETED";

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
  type: "WORKFLOW_RUN_FAILED";

  /** ID of the workflow run that failed */
  workflowRunId: string;

  /** Error message or reason for the failure */
  error: string;
}

/**
 * Union type of all workflow-related events
 */
export type WorkflowEvent =
  | WorkflowRunStartedEvent
  | WorkflowRunCompletedEvent
  | WorkflowRunFailedEvent;

/**
 * Union type of all events in the system
 */
export type SystemEvent = TaskEvent | WorkflowEvent;
