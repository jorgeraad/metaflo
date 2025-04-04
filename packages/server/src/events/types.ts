/**
 * Base event interface for all events in the system.
 */
export enum EventType {
  // Task events
  TASK_CREATED = "TASK_CREATED",
  TASK_READY = "TASK_READY",
  TASK_STARTED = "TASK_STARTED",
  TASK_COMPLETED = "TASK_COMPLETED",
  TASK_FAILED = "TASK_FAILED",
  TASK_DEADLOCKED = "TASK_DEADLOCKED",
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
 * Event emitted when a task is created.
 */
export interface TaskCreatedEvent extends Event {
  type: EventType.TASK_CREATED;

  /** ID of the task that was created */
  taskId: string;

  /** ID of the task run that was created */
  taskRunId: string;
}

/**
 * Event emitted when a task is ready to be executed.
 */
export interface TaskReadyEvent extends Event {
  type: EventType.TASK_READY;

  /** ID of the task that is ready to be executed */
  taskId: string;

  /** ID of the task run that is ready to be executed */
  taskRunId: string;

  /** ID of the root task run this task belongs to */
  rootTaskRunId: string;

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

  /** ID of the task run that started */
  taskRunId: string;

  /** ID of the root task run this task belongs to */
  rootTaskRunId: string;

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

  /** ID of the task run that completed */
  taskRunId: string;

  /** ID of the parent task run this task belongs to */
  parentTaskRunId: string | undefined;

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

  /** ID of the task run that failed */
  taskRunId: string;

  /** ID of the parent task run this task belongs to */
  parentTaskRunId: string | undefined;

  /** Type of the task */
  taskType: string;

  /** Error message describing the failure */
  error: string;
}

/**
 * Event emitted when a task in a workflow has been locked.
 */
export interface TaskDeadlockedEvent extends Event {
  type: EventType.TASK_DEADLOCKED;

  /** ID of the task run that is deadlocked */
  taskRunId: string;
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
