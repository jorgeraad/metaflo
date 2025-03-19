/**
 * Base event interface for all events in the system.
 */
export enum EventType {
  // Task events
  TASK_READY = "TASK_READY",
  TASK_STARTED = "TASK_STARTED",
  TASK_COMPLETED = "TASK_COMPLETED",
  TASK_FAILED = "TASK_FAILED",

  // Legacy workflow events - kept for backward compatibility with existing event handlers
  // These should not be used in new code and will be removed in a future version
  /** @deprecated Use TASK_STARTED instead */
  WORKFLOW_RUN_STARTED = "WORKFLOW_RUN_STARTED",
  /** @deprecated Use TASK_COMPLETED instead */
  WORKFLOW_RUN_COMPLETED = "WORKFLOW_RUN_COMPLETED",
  /** @deprecated Use TASK_FAILED instead */
  WORKFLOW_RUN_FAILED = "WORKFLOW_RUN_FAILED",
  /** @deprecated Use TASK_READY instead */
  WORKFLOW_TASK_READY = "WORKFLOW_TASK_READY",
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
 * Event emitted when a task is ready to be executed.
 */
export interface TaskReadyEvent extends Event {
  type: EventType.TASK_READY;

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
 * Event emitted when a task in a workflow has completed successfully.
 */
export interface TaskCompletedEvent extends Event {
  type: EventType.TASK_COMPLETED;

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
export interface TaskFailedEvent extends Event {
  type: EventType.TASK_FAILED;

  /** ID of the task that failed */
  taskId: string;

  /** ID of the workflow run this task belongs to */
  workflowRunId: string;

  /** Type of the task */
  taskType: string;

  /** Error message describing the failure */
  error: string;
}

/**
 * Union type of all task-related events
 */
export type TaskEvent =
  | TaskReadyEvent
  | TaskStartedEvent
  | TaskCompletedEvent
  | TaskFailedEvent;

/**
 * Union type of all events in the system
 */
export type SystemEvent = TaskEvent;

// LEGACY TYPES BELOW - DEPRECATED

/**
 * @deprecated Use TaskStartedEvent instead
 */
export interface WorkflowRunStartedEvent extends Event {
  type: EventType.WORKFLOW_RUN_STARTED;
  workflowRunId: string;
  workflowId: string;
  inputs: any[];
}

/**
 * @deprecated Use TaskCompletedEvent instead
 */
export interface WorkflowRunCompletedEvent extends Event {
  type: EventType.WORKFLOW_RUN_COMPLETED;
  workflowRunId: string;
  outputs: any[];
  duration: string;
}

/**
 * @deprecated Use TaskFailedEvent instead
 */
export interface WorkflowRunFailedEvent extends Event {
  type: EventType.WORKFLOW_RUN_FAILED;
  workflowRunId: string;
  error: string;
}

/**
 * @deprecated Use TaskReadyEvent instead
 */
export interface WorkflowTaskReadyEvent extends Event {
  type: EventType.WORKFLOW_TASK_READY;
  taskId: string;
  workflowRunId: string;
  taskType: string;
  parentTaskRunId?: string;
}

/**
 * @deprecated Use TaskEvent instead
 */
export type WorkflowEvent =
  | WorkflowRunStartedEvent
  | WorkflowRunCompletedEvent
  | WorkflowRunFailedEvent
  | WorkflowTaskReadyEvent;
