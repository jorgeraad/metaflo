import * as crypto from "crypto";
import {
  EventBus,
  TaskStartedEvent,
  TaskCompletedEvent,
  TaskFailedEvent,
  TaskReadyEvent,
  EventType,
  EventFactory,
} from "../events";
import { db } from "../db/database";
import { TaskRun, TaskStatus, TaskType } from "../../../shared/types";
import logger from "../lib/logger";

/**
 * Service responsible for persisting task run information to the database
 * based on task lifecycle events.
 */
export class TaskRunPersistenceService {
  private logger = logger.child({ component: "TaskRunPersistenceService" });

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
    this.eventBus.on(EventType.TASK_READY, this.handleTaskReady.bind(this));
    this.eventBus.on(EventType.TASK_STARTED, this.handleTaskStarted.bind(this));
    this.eventBus.on(
      EventType.TASK_COMPLETED,
      this.handleTaskCompleted.bind(this)
    );
    this.eventBus.on(EventType.TASK_FAILED, this.handleTaskFailed.bind(this));

    this.logger.info("Registered event handlers for task lifecycle events");
  }

  /**
   * Handles task ready events.
   * No persistence action needed for ready events.
   *
   * @param event The task ready event
   */
  private async handleTaskReady(event: TaskReadyEvent): Promise<void> {
    // No persistence action needed for ready events
    // Tasks are not persisted until they actually start executing
  }

  /**
   * Handles task started events.
   *
   * @param event The task started event
   */
  private async handleTaskStarted(event: TaskStartedEvent): Promise<void> {
    this.logger.info(
      { taskId: event.taskId, rootTaskRunId: event.rootTaskRunId },
      "Task started in workflow run"
    );

    try {
      // Get parent task run if parentTaskRunId is provided
      let rootTaskRunId = event.rootTaskRunId; // Default to workflowRunId for backwards compatibility

      if (event.parentTaskRunId) {
        // If this is a child task, get the parent's rootTaskRunId
        const parentTaskRun = await db.getTaskRun(event.parentTaskRunId);
        if (parentTaskRun) {
          rootTaskRunId = parentTaskRun.rootTaskRunId;
        }
      }

      const taskRun: TaskRun = {
        id: event.taskRunId,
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

      // If this is a workflow-level task (no parent), create a workflow run entry as well
      if (!event.parentTaskRunId && event.taskId === event.rootTaskRunId) {
        this.logger.info(
          { taskId: event.taskId },
          "Creating workflow run entry for task"
        );

        // Create a workflow run entry in the database with minimal data
        // This preserves backward compatibility with code expecting workflow runs
        const workflowRun = {
          id: event.rootTaskRunId,
          workflowId: event.taskId, // The workflow ID is stored in the taskId
          status: TaskStatus.RUNNING,
          startedAt: event.timestamp,
          tasks: [taskRun], // Include this task run in the tasks array
        };

        // Try to get an existing workflow run first to avoid duplicate creation
        const existingWorkflowRun = await db.getWorkflowRun(
          event.rootTaskRunId
        );
        if (!existingWorkflowRun) {
          await db.createWorkflowRun(
            event.rootTaskRunId,
            event.taskId,
            workflowRun
          );
        }
      }

      this.logger.debug(
        {
          taskRunId: event.taskRunId,
          parentTaskRunId: event.parentTaskRunId,
          rootTaskRunId,
        },
        "Created task run with parent and root"
      );
    } catch (error) {
      this.logger.error({ err: error }, "Error handling task started event");
    }
  }

  /**
   * Handles task completed events.
   *
   * @param event The task completed event
   */
  private async handleTaskCompleted(event: TaskCompletedEvent): Promise<void> {
    this.logger.info(
      { taskRunId: event.taskRunId, parentTaskRunId: event.parentTaskRunId },
      "Task completed in workflow run"
    );

    try {
      // Find the task run
      const taskRun = await db.getTaskRun(event.taskRunId);
      if (!taskRun) {
        this.logger.warn(
          {
            taskRunId: event.taskRunId,
            parentTaskRunId: event.parentTaskRunId,
          },
          "Task run not found"
        );
        return;
      }

      // Update the task run
      taskRun.status = TaskStatus.COMPLETED;
      taskRun.completedAt = event.timestamp;
      taskRun.output = event.outputs;

      // Update the task run in the database
      await db.updateTaskRun(taskRun.id, taskRun);

      this.logger.debug(
        { taskRunId: event.taskRunId, status: "COMPLETED" },
        "Updated task status"
      );

      // If this is a workflow-level task (taskId === workflowRunId), update the workflow run too
      if (event.taskRunId === event.parentTaskRunId) {
        this.logger.info(
          { workflowRunId: event.parentTaskRunId },
          "Updating workflow run"
        );

        // Get the workflow run
        const workflowRun = await db.getWorkflowRun(event.parentTaskRunId);
        if (workflowRun) {
          // Update workflow run status
          workflowRun.status = "COMPLETED";
          workflowRun.completedAt = event.timestamp;

          // Ensure all task runs are associated with the workflow run
          await this.ensureTasksAssociated(event.parentTaskRunId, workflowRun);
        }
      }
    } catch (error) {
      this.logger.error(
        { err: error, taskRunId: event.taskRunId },
        "Error handling task completed event"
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
        this.logger.warn({ parentTaskRunId }, "Parent task run not found");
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
            taskRunId: parentTaskRun.id,
            parentTaskRunId: parentTaskRun.rootTaskRunId,
            taskType: parentTaskRun.taskType,
            outputs: parentTaskRun.output,
          })
        );
      }
    } catch (error) {
      this.logger.error(
        { err: error, parentTaskRunId },
        "Error checking parent status"
      );
    }
  }

  /**
   * Handles task failed events.
   *
   * @param event The task failed event
   */
  private async handleTaskFailed(event: TaskFailedEvent): Promise<void> {
    this.logger.info(
      { taskRunId: event.taskRunId, parentTaskRunId: event.parentTaskRunId },
      "Task failed in workflow run"
    );

    try {
      // Find the task run
      const taskRun = await db.getTaskRun(event.taskRunId);
      if (!taskRun) {
        this.logger.warn(
          {
            taskRunId: event.taskRunId,
            parentTaskRunId: event.parentTaskRunId,
          },
          "Task run not found"
        );
        return;
      }

      // Update the task run
      taskRun.status = TaskStatus.FAILED;
      taskRun.completedAt = event.timestamp;
      taskRun.error = event.error;

      // Update the task run in the database
      await db.updateTaskRun(taskRun.id, taskRun);

      this.logger.debug(
        { taskRunId: event.taskRunId, status: "FAILED" },
        "Updated task status"
      );

      // If this is a workflow-level task (taskId === workflowRunId), update the workflow run too
      if (event.taskRunId === event.parentTaskRunId) {
        this.logger.info(
          { workflowRunId: event.parentTaskRunId },
          "Updating workflow run"
        );

        // Get the workflow run
        const workflowRun = await db.getWorkflowRun(event.parentTaskRunId);
        if (workflowRun) {
          // Update workflow run status
          workflowRun.status = "FAILED";
          workflowRun.completedAt = event.timestamp;
          workflowRun.error = event.error;

          // Ensure all task runs are associated with the workflow run
          await this.ensureTasksAssociated(event.parentTaskRunId, workflowRun);
        }
      }
    } catch (error) {
      this.logger.error(
        { err: error, taskRunId: event.taskRunId },
        "Error handling task failed event"
      );
    }
  }

  /**
   * Ensures all task runs are properly associated with a workflow run.
   *
   * @param workflowRunId The ID of the workflow run
   * @param workflowRun The workflow run object
   */
  private async ensureTasksAssociated(
    workflowRunId: string,
    workflowRun: any
  ): Promise<void> {
    try {
      // Get all task runs for this workflow run
      const taskRuns = await db.listTaskRuns(workflowRunId);

      // Ensure the workflow run has all task runs properly associated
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
            this.logger.debug(
              { taskId: taskRun.taskId, workflowRunId },
              "Added missing task to workflow run"
            );
          }
        }

        // Update the workflow run if changes were made
        if (updated) {
          await db.updateWorkflowRun(workflowRunId, workflowRun);
          this.logger.info(
            { workflowRunId, taskCount: workflowRun.tasks.length },
            "Updated workflow run to include all task runs"
          );
        }
      }
    } catch (error) {
      this.logger.error(
        { err: error, workflowRunId },
        "Error ensuring tasks associated"
      );
    }
  }
}
