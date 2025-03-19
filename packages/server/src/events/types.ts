/**
 * Base event interface for all events in the system.
 */
export enum EventType {
  // Task events
  TASK_READY = "TASK_READY",
  TASK_STARTED = "TASK_STARTED",
  TASK_COMPLETED = "TASK_COMPLETED",
  TASK_FAILED = "TASK_FAILED",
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
