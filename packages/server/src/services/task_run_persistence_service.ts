import * as crypto from "crypto";
import {
  EventBus,
  TaskStartedEvent,
  TaskCompletedEvent,
  TaskFailedEvent,
  WorkflowRunStartedEvent,
  WorkflowRunCompletedEvent,
  WorkflowRunFailedEvent,
  EventType,
  EventFactory,
} from "../events";
import { db } from "../db/database";
import { TaskRun, TaskStatus, TaskType } from "../../../shared/types";

/**
 * Service responsible for persisting task run information to the database
 * based on task lifecycle events.
 */
export class TaskRunPersistenceService {
  /**
   * Creates a new TaskRunPersistenceService.
   *
   * @param eventBus The event bus to listen for events (defaults to global instance)
   */
  constructor(private readonly eventBus: EventBus) {
    this.registerEventHandlers();
  }

  /**
   * Registers event handlers for task lifecycle events.
   */
  private registerEventHandlers(): void {
    // Task lifecycle events
    this.eventBus.on(EventType.TASK_STARTED, this.handleTaskStarted.bind(this));
    this.eventBus.on(
      EventType.TASK_COMPLETED,
      this.handleTaskCompleted.bind(this)
    );
    this.eventBus.on(EventType.TASK_FAILED, this.handleTaskFailed.bind(this));

    // Workflow lifecycle events
    this.eventBus.on(
      EventType.WORKFLOW_RUN_STARTED,
      this.handleWorkflowRunStarted.bind(this)
    );
    this.eventBus.on(
      EventType.WORKFLOW_RUN_COMPLETED,
      this.handleWorkflowRunCompleted.bind(this)
    );
    this.eventBus.on(
      EventType.WORKFLOW_RUN_FAILED,
      this.handleWorkflowRunFailed.bind(this)
    );

    console.log(
      "[TaskRunPersistenceService] Registered event handlers for task and workflow lifecycle events"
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

      // Get parent task run if parentTaskRunId is provided
      let rootTaskRunId = event.workflowRunId; // Default to workflowRunId for backwards compatibility

      if (event.parentTaskRunId) {
        // If this is a child task, get the parent's rootTaskRunId
        const parentTaskRun = await db.getTaskRun(event.parentTaskRunId);
        if (parentTaskRun) {
          rootTaskRunId = parentTaskRun.rootTaskRunId;
        }
      }

      const taskRun: TaskRun = {
        id: taskRunId,
        taskId: event.taskId,
        taskType: (event.taskType as TaskType) || TaskType.LLM, // Cast to TaskType
        status: TaskStatus.RUNNING,
        startedAt: event.timestamp,
        parentTaskRunId: event.parentTaskRunId,
        rootTaskRunId: rootTaskRunId,
      };

      // Create the task run in the database
      await db.createTaskRun(
        taskRun.id,
        taskRun.rootTaskRunId,
        taskRun.taskId,
        taskRun,
        taskRun.parentTaskRunId
      );

      console.log(
        `[TaskRunPersistenceService] Created task run ${taskRunId} with root ${rootTaskRunId}`
      );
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

      console.log(
        `[TaskRunPersistenceService] Updated task ${event.taskId} with status COMPLETED`
      );

      // Check if this task has a parent, and if all siblings are complete
      if (taskRun.parentTaskRunId) {
        await this.checkAndUpdateParentStatus(
          taskRun.parentTaskRunId,
          taskRun.rootTaskRunId
        );
      }
    } catch (error) {
      console.error(
        `[TaskRunPersistenceService] Error handling task completed event: ${error}`
      );
    }
  }

  /**
   * Check if all children of a parent task are complete, and if so, mark the parent as complete
   */
  private async checkAndUpdateParentStatus(
    parentTaskRunId: string,
    rootTaskRunId: string
  ): Promise<void> {
    try {
      // Get the parent task run
      const parentTaskRun = await db.getTaskRun(parentTaskRunId);
      if (!parentTaskRun) {
        console.warn(`Parent task run ${parentTaskRunId} not found`);
        return;
      }

      // Find all children of this parent
      const allChildTasks = await db.getTaskRunsByParent(parentTaskRunId);

      // Check if any child tasks are still running
      const hasIncompleteChildren = allChildTasks.some(
        (task: TaskRun) =>
          task.status !== TaskStatus.COMPLETED &&
          task.status !== TaskStatus.FAILED
      );

      // If all children are complete/failed, mark the parent as complete
      if (!hasIncompleteChildren) {
        // Check if any child tasks failed
        const hasFailedChildren = allChildTasks.some(
          (task: TaskRun) => task.status === TaskStatus.FAILED
        );

        if (hasFailedChildren) {
          // If any child failed, mark parent as failed
          parentTaskRun.status = TaskStatus.FAILED;
          parentTaskRun.completedAt = new Date().toISOString();
          parentTaskRun.error =
            "Task failed because one or more child tasks failed";
        } else {
          // All children completed successfully
          parentTaskRun.status = TaskStatus.COMPLETED;
          parentTaskRun.completedAt = new Date().toISOString();
        }

        // create TASK_COMPLETED_EVENT for parent by calling createCompletedEvent

        await this.eventBus.emit(
          EventFactory.createTaskCompletedEvent({
            taskId: parentTaskRun.id,
            workflowRunId: parentTaskRun.rootTaskRunId,
            taskType: parentTaskRun.taskType,
            outputs: parentTaskRun.output,
          })
        );
      }
    } catch (error) {
      console.error(
        `[TaskRunPersistenceService] Error checking parent status: ${error}`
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
      `[TaskRunPersistenceService] Task ${event.taskId} failed in workflow run ${event.workflowRunId}`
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

      console.log(
        `[TaskRunPersistenceService] Updated task ${event.taskId} with status FAILED`
      );
    } catch (error) {
      console.error(
        `[TaskRunPersistenceService] Error handling task failed event: ${error}`
      );
    }
  }

  /**
   * Finds a task run by its task ID and workflow run ID.
   *
   * @param taskId The ID of the task
   * @param workflowRunId The ID of the workflow run
   * @returns The task run if found, otherwise null
   */
  private async findTaskRun(
    taskId: string,
    workflowRunId: string
  ): Promise<TaskRun | null> {
    // Get all task runs for the workflow run
    const taskRuns = await db.listTaskRuns(workflowRunId);

    // Find the task run with the matching taskId
    return taskRuns.find((taskRun) => taskRun.taskId === taskId) || null;
  }

  /**
   * Handles workflow run started events.
   *
   * @param event The workflow run started event
   */
  private async handleWorkflowRunStarted(
    event: WorkflowRunStartedEvent
  ): Promise<void> {
    console.log(
      `[TaskRunPersistenceService] Workflow run ${event.workflowRunId} started for workflow ${event.workflowId}`
    );

    // The workflow run was already created in the ExecutionService, so no need to create it here
    // We could add additional processing if needed in the future
  }

  /**
   * Handles workflow run completed events.
   *
   * @param event The workflow run completed event
   */
  private async handleWorkflowRunCompleted(
    event: WorkflowRunCompletedEvent
  ): Promise<void> {
    console.log(
      `[TaskRunPersistenceService] Workflow run ${event.workflowRunId} completed`
    );

    try {
      // Get the workflow run
      const workflowRun = await db.getWorkflowRun(event.workflowRunId);
      if (!workflowRun) {
        console.warn(
          `[TaskRunPersistenceService] Workflow run ${event.workflowRunId} not found when processing completion`
        );
        return;
      }

      // Get all task runs for this workflow run
      const taskRuns = await db.listTaskRuns(event.workflowRunId);

      // Ensure the workflow run has all task runs properly associated
      // This is a defensive measure in case some tasks weren't properly associated during execution
      if (taskRuns.length > 0) {
        // Check if each task run is in the workflow run tasks array
        if (!workflowRun.tasks) {
          workflowRun.tasks = [];
        }

        const workflowTaskIds = new Set(
          workflowRun.tasks
            .filter((t: TaskRun) => t && t.taskId) // Ensure we only consider valid tasks
            .map((t: TaskRun) => t.taskId)
        );

        let updated = false;
        for (const taskRun of taskRuns) {
          // Only add the task if its taskId is not already in the workflow
          if (taskRun.taskId && !workflowTaskIds.has(taskRun.taskId)) {
            workflowRun.tasks.push(taskRun);
            workflowTaskIds.add(taskRun.taskId); // Add to set to avoid duplicates
            updated = true;
            console.log(
              `[TaskRunPersistenceService] Added missing task ${taskRun.taskId} to workflow run ${event.workflowRunId}`
            );
          }
        }

        // Update the workflow run if changes were made
        if (updated) {
          await db.updateWorkflowRun(event.workflowRunId, workflowRun);
          console.log(
            `[TaskRunPersistenceService] Updated workflow run ${event.workflowRunId} to include all task runs`
          );
        }
      }
    } catch (error) {
      console.error(
        `[TaskRunPersistenceService] Error handling workflow run completed event: ${error}`
      );
    }
  }

  /**
   * Handles workflow run failed events.
   *
   * @param event The workflow run failed event
   */
  private async handleWorkflowRunFailed(
    event: WorkflowRunFailedEvent
  ): Promise<void> {
    console.log(
      `[TaskRunPersistenceService] Workflow run ${event.workflowRunId} failed: ${event.error}`
    );

    try {
      // Similar to completed event, ensure all task runs are properly associated
      const workflowRun = await db.getWorkflowRun(event.workflowRunId);
      if (!workflowRun) {
        console.warn(
          `[TaskRunPersistenceService] Workflow run ${event.workflowRunId} not found when processing failure`
        );
        return;
      }

      // Get all task runs for this workflow run
      const taskRuns = await db.listTaskRuns(event.workflowRunId);

      // Ensure the workflow run has all task runs properly associated
      if (taskRuns.length > 0) {
        if (!workflowRun.tasks) {
          workflowRun.tasks = [];
        }

        const workflowTaskIds = new Set(
          workflowRun.tasks
            .filter((t: TaskRun) => t && t.taskId) // Ensure we only consider valid tasks
            .map((t: TaskRun) => t.taskId)
        );

        let updated = false;
        for (const taskRun of taskRuns) {
          // Only add the task if its taskId is not already in the workflow
          if (taskRun.taskId && !workflowTaskIds.has(taskRun.taskId)) {
            workflowRun.tasks.push(taskRun);
            workflowTaskIds.add(taskRun.taskId); // Add to set to avoid duplicates
            updated = true;
            console.log(
              `[TaskRunPersistenceService] Added missing task ${taskRun.taskId} to workflow run ${event.workflowRunId}`
            );
          }
        }

        if (updated) {
          await db.updateWorkflowRun(event.workflowRunId, workflowRun);
          console.log(
            `[TaskRunPersistenceService] Updated workflow run ${event.workflowRunId} to include all task runs`
          );
        }
      }
    } catch (error) {
      console.error(
        `[TaskRunPersistenceService] Error handling workflow run failed event: ${error}`
      );
    }
  }
}
