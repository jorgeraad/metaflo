import * as crypto from "crypto";
import {
  TaskReadyEvent,
  TaskStartedEvent,
  TaskCompletedEvent,
  TaskFailedEvent,
  EventType,
} from "./types";

/**
 * Factory class for creating properly structured events.
 */
export class EventFactory {
  /**
   * Creates a TaskReadyEvent.
   */
  static createTaskReadyEvent(params: {
    taskId: string;
    workflowRunId: string;
    taskType: string;
    parentTaskRunId?: string;
  }): TaskReadyEvent {
    return {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      type: EventType.TASK_READY,
      ...params,
    };
  }

  /**
   * Creates a TaskStartedEvent.
   */
  static createTaskStartedEvent(params: {
    taskId: string;
    workflowRunId: string;
    taskType: string;
    taskConfig: any;
    parentTaskRunId?: string;
  }): TaskStartedEvent {
    return {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      type: EventType.TASK_STARTED,
      ...params,
    };
  }

  /**
   * Creates a TaskCompletedEvent.
   */
  static createTaskCompletedEvent(params: {
    taskId: string;
    workflowRunId: string;
    taskType: string;
    outputs: any[];
  }): TaskCompletedEvent {
    return {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      type: EventType.TASK_COMPLETED,
      ...params,
    };
  }

  /**
   * Creates a TaskFailedEvent.
   */
  static createTaskFailedEvent(params: {
    taskId: string;
    workflowRunId: string;
    taskType: string;
    error: string;
  }): TaskFailedEvent {
    return {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      type: EventType.TASK_FAILED,
      ...params,
    };
  }
}
