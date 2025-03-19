import * as crypto from "crypto";
import {
  TaskStartedEvent,
  TaskCompletedEvent,
  WorkflowRunStartedEvent,
  WorkflowRunCompletedEvent,
  WorkflowRunFailedEvent,
  WorkflowTaskReadyEvent,
  TaskFailedEvent,
  EventType,
} from "./types";

/**
 * Factory class for creating properly structured events.
 */
export class EventFactory {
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

  /**
   * Creates a WorkflowRunStartedEvent.
   */
  static createWorkflowRunStartedEvent(params: {
    workflowRunId: string;
    workflowId: string;
    inputs: any[];
  }): WorkflowRunStartedEvent {
    return {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      type: EventType.WORKFLOW_RUN_STARTED,
      ...params,
    };
  }

  /**
   * Creates a WorkflowRunCompletedEvent.
   */
  static createWorkflowRunCompletedEvent(params: {
    workflowRunId: string;
    outputs: any[];
    duration: string;
  }): WorkflowRunCompletedEvent {
    return {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      type: EventType.WORKFLOW_RUN_COMPLETED,
      ...params,
    };
  }

  /**
   * Creates a WorkflowRunFailedEvent.
   */
  static createWorkflowRunFailedEvent(params: {
    workflowRunId: string;
    error: string;
  }): WorkflowRunFailedEvent {
    return {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      type: EventType.WORKFLOW_RUN_FAILED,
      ...params,
    };
  }

  /**
   * Creates a WorkflowTaskReadyEvent.
   */
  static createWorkflowTaskReadyEvent(params: {
    taskId: string;
    workflowRunId: string;
    taskType: string;
    parentTaskRunId?: string;
  }): WorkflowTaskReadyEvent {
    return {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      type: EventType.WORKFLOW_TASK_READY,
      ...params,
    };
  }
}
