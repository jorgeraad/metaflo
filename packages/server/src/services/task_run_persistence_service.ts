import * as crypto from "crypto";
import {
  EventBus,
  TaskStartedEvent,
  TaskCompletedEvent,
  TaskFailedEvent,
  eventBus,
  EventType,
} from "../events";
import { db } from "../db/database";
import { TaskRun, TaskStatus } from "../../../shared/types";

/**
 * Service responsible for persisting task run information to the database
 * based on task lifecycle events.
 */
export class TaskRunPersistenceService {
  private eventBus: EventBus;

  /**
   * Creates a new TaskRunPersistenceService.
   *
   * @param eventBus The event bus to listen for events (defaults to global instance)
   */
  constructor(customEventBus?: EventBus) {
    this.eventBus = customEventBus || eventBus;
    this.registerEventHandlers();
  }

  /**
   * Registers event handlers for task lifecycle events.
   */
  private registerEventHandlers(): void {
    this.eventBus.on(EventType.TASK_STARTED, this.handleTaskStarted.bind(this));
    this.eventBus.on(
      EventType.TASK_COMPLETED,
      this.handleTaskCompleted.bind(this)
    );
    this.eventBus.on(EventType.TASK_FAILED, this.handleTaskFailed.bind(this));

    console.log(
      "[TaskRunPersistenceService] Registered event handlers for task lifecycle events"
    );
  }

  /**
   * Handles task started events.
   *
   * @param event The task started event
   */
  private async handleTaskStarted(event: TaskStartedEvent): Promise<void> {
    console.log(
      `[TaskRunPersistenceService] Task ${event.taskId} started in workflow run ${event.workflowRunId}`
    );

    try {
      // Create a new task run with taskId stored explicitly
      const taskRunId = crypto.randomUUID();
      const taskRun: TaskRun = {
        id: taskRunId,
        taskId: event.taskId,
        status: "RUNNING" as TaskStatus,
        startedAt: event.timestamp,
        parentTaskRunId: event.parentTaskRunId, // Add parent task run ID if present
        workflowRunId: event.workflowRunId,
      };

      // Create the task run in the database
      await db.createTaskRun(
        taskRun.id,
        event.workflowRunId,
        event.taskId,
        taskRun,
        event.parentTaskRunId // Pass parent task run ID to the database
      );

      // Update the workflow run to include this task
      const workflowRun = await db.getWorkflowRun(event.workflowRunId);
      if (workflowRun) {
        // If tasks array doesn't exist, create it
        if (!workflowRun.tasks) {
          workflowRun.tasks = [];
        }

        // Add the task to the workflow run
        workflowRun.tasks.push(taskRun);
        await db.updateWorkflowRun(event.workflowRunId, workflowRun);

        console.log(
          `[TaskRunPersistenceService] Updated workflow run ${event.workflowRunId} to include task ${event.taskId} (task run ID: ${taskRunId})`
        );
      } else {
        console.warn(
          `[TaskRunPersistenceService] Workflow run ${event.workflowRunId} not found when processing task start`
        );
      }
    } catch (error) {
      console.error(
        `[TaskRunPersistenceService] Error handling task started event: ${error}`
      );
    }
  }

  /**
   * Handles task completed events.
   *
   * @param event The task completed event
   */
  private async handleTaskCompleted(event: TaskCompletedEvent): Promise<void> {
    console.log(
      `[TaskRunPersistenceService] Task ${event.taskId} completed in workflow run ${event.workflowRunId}`
    );

    try {
      // Find the task run
      const taskRun = await this.findTaskRun(event.taskId, event.workflowRunId);
      if (!taskRun) {
        console.warn(
          `[TaskRunPersistenceService] Task run not found for task ${event.taskId} in workflow run ${event.workflowRunId}`
        );
        return;
      }

      // Update the task run
      taskRun.status = TaskStatus.COMPLETED;
      taskRun.completedAt = event.timestamp;
      taskRun.output = event.outputs;

      // Update the task run in the database
      await db.updateTaskRun(taskRun.id, taskRun);

      // Update the workflow run to include this task update
      const workflowRun = await db.getWorkflowRun(event.workflowRunId);
      if (workflowRun) {
        // Ensure tasks array exists
        if (!workflowRun.tasks) {
          workflowRun.tasks = [];
        }

        // Find the task in the workflow run by taskId
        const taskIndex = workflowRun.tasks.findIndex(
          (t) => t && t.taskId === event.taskId
        );

        if (taskIndex >= 0) {
          // Update existing task
          workflowRun.tasks[taskIndex] = taskRun;
          await db.updateWorkflowRun(event.workflowRunId, workflowRun);
          console.log(
            `[TaskRunPersistenceService] Updated task ${event.taskId} in workflow run ${event.workflowRunId}`
          );
        } else {
          // Add task if it doesn't exist in the workflow
          workflowRun.tasks.push(taskRun);
          await db.updateWorkflowRun(event.workflowRunId, workflowRun);
          console.log(
            `[TaskRunPersistenceService] Added task ${event.taskId} to workflow run ${event.workflowRunId}`
          );
        }
      }
    } catch (error) {
      console.error(
        `[TaskRunPersistenceService] Error handling task completed event: ${error}`
      );
    }
  }

  /**
   * Handles task failed events.
   *
   * @param event The task failed event
   */
  private async handleTaskFailed(event: TaskFailedEvent): Promise<void> {
    console.log(
      `[TaskRunPersistenceService] Task ${event.taskId} failed in workflow run ${event.workflowRunId}: ${event.error}`
    );

    try {
      // Find the task run
      const taskRun = await this.findTaskRun(event.taskId, event.workflowRunId);
      if (!taskRun) {
        console.warn(
          `[TaskRunPersistenceService] Task run not found for task ${event.taskId} in workflow run ${event.workflowRunId}`
        );
        return;
      }

      // Update the task run
      taskRun.status = TaskStatus.FAILED;
      taskRun.completedAt = event.timestamp;
      taskRun.error = event.error;

      // Update the task run in the database
      await db.updateTaskRun(taskRun.id, taskRun);

      // Update the workflow run to include this task update
      const workflowRun = await db.getWorkflowRun(event.workflowRunId);
      if (workflowRun) {
        // Ensure tasks array exists
        if (!workflowRun.tasks) {
          workflowRun.tasks = [];
        }

        // Find the task in the workflow run by taskId
        const taskIndex = workflowRun.tasks.findIndex(
          (t) => t && t.taskId === event.taskId
        );

        if (taskIndex >= 0) {
          // Update existing task
          workflowRun.tasks[taskIndex] = taskRun;
          await db.updateWorkflowRun(event.workflowRunId, workflowRun);
          console.log(
            `[TaskRunPersistenceService] Updated failed task ${event.taskId} in workflow run ${event.workflowRunId}`
          );
        } else {
          // Add task if it doesn't exist in the workflow
          workflowRun.tasks.push(taskRun);
          await db.updateWorkflowRun(event.workflowRunId, workflowRun);
          console.log(
            `[TaskRunPersistenceService] Added failed task ${event.taskId} to workflow run ${event.workflowRunId}`
          );
        }
      }
    } catch (error) {
      console.error(
        `[TaskRunPersistenceService] Error handling task failed event: ${error}`
      );
    }
  }

  /**
   * Helper method to find a task run by taskId and workflowRunId.
   *
   * @param taskId The ID of the task
   * @param workflowRunId The ID of the workflow run
   * @returns The task run if found, null otherwise
   */
  private async findTaskRun(
    taskId: string,
    workflowRunId: string
  ): Promise<TaskRun | null> {
    try {
      // Get all task runs for the workflow run
      const taskRuns = await db.listTaskRuns(workflowRunId);

      // Find the task run with the matching taskId
      return taskRuns.find((tr) => tr.taskId === taskId) || null;
    } catch (error) {
      console.error(
        `[TaskRunPersistenceService] Error finding task run: ${error}`
      );
      return null;
    }
  }
}

// Export class only, not singleton instance
// The ServiceManager will create and manage the instance
