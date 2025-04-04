import { db } from "../db/database";
import { WorkflowValidationError, WorkflowExecutionError } from "../errors";
import {
  TaskStatus,
  TaskType,
  WorkflowConfig,
  TaskRun,
} from "../../../shared/types";
import * as crypto from "crypto";

// Helper for generating UUIDs (easier to mock in tests)
export const generateUUID = () => crypto.randomUUID();
import {
  EventBus,
  EventFactory,
  EventType,
  TaskCompletedEvent,
  TaskFailedEvent,
  TaskReadyEvent,
} from "../events";
import { WorkflowState } from "../workflows/workflow_state";
import { WorkflowValidator } from "../workflows/validation/workflow_validator";
import { Task, TaskContext } from "../tasks/task";
import { TaskFactory } from "../tasks/task_factory";
import { WorkflowTask } from "../tasks/workflow/workflow_task";
import { ExecutionContext, isReference } from "../utils/reference_resolver";
import logger from "../lib/logger";
import { WorkflowStateRegistry } from "../workflows/workflow_state_registry";

/**
 * Service for executing workflows
 */
export class ExecutionService {
  private logger = logger.child({ component: "ExecutionService" });

  constructor(
    private readonly taskFactory: TaskFactory,
    private readonly eventBus: EventBus,
    private readonly workflowValidator: WorkflowValidator,
    private readonly workflowStateRegistry: WorkflowStateRegistry
  ) {
    // Register for unified task events
    this.eventBus.on(EventType.TASK_READY, this.handleTaskReady.bind(this));
    this.eventBus.on(
      EventType.TASK_COMPLETED,
      this.handleTaskCompleted.bind(this)
    );
    this.eventBus.on(EventType.TASK_FAILED, this.handleTaskFailed.bind(this));
  }

  /**
   * Handles task ready events, which are emitted when a task is ready to be executed.
   */
  private async handleTaskReady(event: TaskReadyEvent): Promise<void> {
    this.logger.info(
      {
        taskRunId: event.taskRunId,
        parentTaskRunId: event.parentTaskRunId,
        taskId: event.taskId,
      },
      "Task ready event received"
    );

    // First try to get the workflow state for the event's parent task run id
    let workflowState = this.workflowStateRegistry.get(event.parentTaskRunId!);

    if (!workflowState) {
      this.logger.warn(
        { parentTaskRunId: event.parentTaskRunId },
        "No active workflow found for run ID"
      );
      return;
    }

    this.logger.info(
      {
        taskRunId: event.taskRunId,
        taskId: event.taskId,
        parentTaskRunId: event.parentTaskRunId,
      },
      "Starting task execution"
    );

    // Get the task from the workflow state
    const task = workflowState.getTask(event.taskRunId);
    if (task) {
      // Execute the task without awaiting it to allow parallel execution
      // This way, if a task is blocked (like WorkflowTask waiting for its nested workflow),
      // it won't prevent other tasks from starting
      this.executeTask(task, workflowState).catch((error: Error) => {
        this.logger.error(
          { err: error, taskRunId: event.taskRunId },
          "Unhandled error in task execution"
        );
      });
    } else {
      this.logger.warn(
        { taskRunId: event.taskRunId, parentTaskRunId: event.parentTaskRunId },
        "Task not found in workflow"
      );
    }
  }

  /**
   * Handles task completed events, which are emitted when a task has finished execution.
   */
  private async handleTaskCompleted(event: TaskCompletedEvent): Promise<void> {
    if (!event.parentTaskRunId) {
      this.logger.info(
        { taskRunId: event.taskRunId },
        "No parent task run ID found"
      );
      return;
    }

    const workflowState = this.workflowStateRegistry.get(event.parentTaskRunId);
    if (!workflowState) {
      this.logger.warn(
        { parentTaskRunId: event.parentTaskRunId, taskRunId: event.taskRunId },
        "No workflow state found for parent task run"
      );
      return;
    }

    this.logger.info(
      { taskRunId: event.taskRunId, parentTaskRunId: event.parentTaskRunId },
      "Task completed successfully"
    );

    try {
      // Get the existing task run that represents the workflow
      const taskRun = await db.getTaskRun(event.parentTaskRunId);
      if (!taskRun) {
        this.logger.warn(
          { parentTaskRunId: event.parentTaskRunId },
          "Task run not found in database"
        );
        return;
      }

      // Update status and completion time
      taskRun.status = TaskStatus.COMPLETED;
      taskRun.completedAt = event.timestamp;
      taskRun.output = event.outputs;

      // Calculate duration for logging purposes
      let durationMs = 0;
      if (taskRun.startedAt) {
        const startDate = new Date(taskRun.startedAt);
        const endDate = new Date(taskRun.completedAt);
        durationMs = endDate.getTime() - startDate.getTime();
        this.logger.info(
          { durationMs, parentTaskRunId: event.parentTaskRunId },
          "Workflow execution completed"
        );
      }

      // Update the task run in the database
      await db.updateTaskRun(event.parentTaskRunId, taskRun);

      this.logger.info(
        { parentTaskRunId: event.parentTaskRunId, status: "COMPLETED" },
        "Task run status updated"
      );
    } catch (error) {
      this.logger.error(
        {
          err: error,
          parentTaskRunId: event.parentTaskRunId,
          taskRunId: event.taskRunId,
        },
        "Error updating parent task run"
      );
    }

    // Check if workflow is complete
    if (workflowState.isComplete()) {
      this.logger.info(
        { parentTaskRunId: event.parentTaskRunId },
        "All tasks in workflow completed"
      );
    }
  }

  /**
   * Handles task failed events, which are emitted when a task has failed execution.
   */
  private async handleTaskFailed(event: TaskFailedEvent): Promise<void> {
    const workflowState = this.workflowStateRegistry.get(event.parentTaskRunId);
    if (!workflowState) {
      this.logger.warn(
        { parentTaskRunId: event.parentTaskRunId },
        "No active workflow found for run ID"
      );
      return;
    }

    this.logger.error(
      {
        taskRunId: event.taskRunId,
        parentTaskRunId: event.parentTaskRunId,
        error: event.error,
      },
      "Task execution failed"
    );

    // If this is a workflow-level task failure, update the task run
    if (event.taskRunId === event.parentTaskRunId) {
      try {
        // Get the existing task run that represents the workflow
        const taskRun = await db.getTaskRun(event.parentTaskRunId);
        if (!taskRun) {
          this.logger.warn(
            { parentTaskRunId: event.parentTaskRunId },
            "Task run not found in database"
          );
          return;
        }

        // Update status and completion time
        taskRun.status = TaskStatus.FAILED;
        taskRun.completedAt = event.timestamp;
        taskRun.error = event.error;

        // Calculate duration for logging purposes
        let durationMs = 0;
        if (taskRun.startedAt) {
          const startDate = new Date(taskRun.startedAt);
          const endDate = new Date(taskRun.completedAt);
          durationMs = endDate.getTime() - startDate.getTime();
          this.logger.info(
            {
              durationMs,
              parentTaskRunId: event.parentTaskRunId,
              status: "FAILED",
            },
            "Workflow execution failed"
          );
        }

        // Update the task run in the database
        await db.updateTaskRun(event.parentTaskRunId, taskRun);

        this.logger.info(
          { parentTaskRunId: event.parentTaskRunId, status: "FAILED" },
          "Task run status updated"
        );
      } catch (error) {
        this.logger.error(
          { err: error, parentTaskRunId: event.parentTaskRunId },
          "Error updating task run"
        );
      }
    } else {
      // For non-workflow task failures, fail the workflow
      await this.eventBus.emit(
        EventFactory.createTaskFailedEvent({
          taskRunId: workflowState.workflowRunId, // Use workflow ID as task ID for root task
          parentTaskRunId: workflowState.workflowRunId,
          taskType: TaskType.WORKFLOW,
          error: `Workflow failed due to failed task: ${event.taskRunId} - ${event.error}`,
        })
      );
    }

    this.logger.info(
      {
        parentTaskRunId: event.parentTaskRunId,
        failedTaskRunId: event.taskRunId,
      },
      "Workflow failure recorded"
    );
  }

  /**
   * Execute a task and update the workflow state
   */
  private async executeTask(
    task: Task<any, any>,
    workflowState: WorkflowState
  ): Promise<void> {
    try {
      // Mark task as running in workflow state
      workflowState.markTaskAsRunning(task.context.taskRunId);

      this.logger.info(
        {
          taskRunId: task.context.taskRunId,
          parentTaskRunId: task.context.parentTaskRunId,
          taskId: task.id,
          taskType: task.getTaskType(),
        },
        "Executing task"
      );

      // Create inputs object for event
      const inputsForEvent = Object.entries(task.inputs).map(
        ([paramName, paramInput]) => {
          // Handle string inputs (direct values or $ references)
          if (typeof paramInput === "string") {
            const isRef = isReference(paramInput);
            return {
              valueId: `${task.id}_${paramName}${isRef ? "_ref" : ""}`,
              parameterName: paramName,
              description: isRef
                ? `Reference parameter ${paramName}`
                : `Static string value for ${paramName}`,
              value: isRef ? undefined : paramInput,
            };
          }
          // Handle other value types (number, boolean, object, etc.)
          else {
            return {
              valueId: `${task.id}_${paramName}`,
              parameterName: paramName,
              description: `Value for ${paramName}`,
              value: paramInput,
            };
          }
        }
      );

      // Emit task started event
      await this.eventBus.emit(
        EventFactory.createTaskStartedEvent({
          taskId: task.id,
          taskRunId: task.context.taskRunId,
          parentTaskRunId: task.context.parentTaskRunId,
          rootTaskRunId: task.context.rootTaskRunId,
          taskType: task.getTaskType(),
          taskConfig: {
            inputs: inputsForEvent,
            outputs: [], // We'll determine outputs after execution
          },
        })
      );

      // Get execution context from workflow state
      const executionContext = workflowState.getExecutionContext();

      // Execute the task with the execution context
      const result = await task.execute(executionContext);

      // Convert result to appropriate format for the workflow state
      // If result is already an object, use it directly
      // Otherwise, wrap in an object with a default output name
      const normalizedResult =
        typeof result === "object" && result !== null
          ? result
          : { output: result };

      // Update the workflow state with the task results
      workflowState.completeTask(task.context.taskRunId, normalizedResult);

      // Emit task completed event
      await this.eventBus.emit(
        EventFactory.createTaskCompletedEvent({
          taskRunId: task.context.taskRunId,
          parentTaskRunId: task.context.parentTaskRunId,
          taskType: task.getTaskType(),
          outputs: Array.isArray(normalizedResult)
            ? normalizedResult
            : [normalizedResult],
        })
      );

      // Find and emit events for newly ready tasks
      const tasksEmitted = this.findAndEmitReadyTasks(workflowState);

      if (!tasksEmitted && workflowState.hasPendingTasks()) {
        this.logger.warn(
          {
            workflowRunId: workflowState.workflowRunId,
            pendingTasks: true,
          },
          "Potential workflow deadlock detected"
        );

        // Check for potential deadlock
        await this.eventBus.emit(
          EventFactory.createTaskDeadlockedEvent({
            taskRunId: workflowState.workflowRunId,
          })
        );
      }
    } catch (error) {
      // Handle task execution error
      this.logger.error(
        {
          err: error,
          taskRunId: task.context.taskRunId,
          taskId: task.id,
          taskType: task.getTaskType(),
        },
        "Task execution error"
      );

      // Mark task as failed in workflow state
      workflowState.failTask(
        task.context.taskRunId,
        error instanceof Error ? error.message : String(error)
      );

      // Emit task failed event
      await this.eventBus.emit(
        EventFactory.createTaskFailedEvent({
          taskRunId: task.context.taskRunId,
          parentTaskRunId: workflowState.workflowRunId,
          taskType: task.getTaskType(),
          error: error instanceof Error ? error.message : String(error),
        })
      );

      // Re-throw the error to be handled by the workflow task
      throw error;
    }
  }

  /**
   * Finds tasks that are ready to execute and emits events for them
   */
  private findAndEmitReadyTasks(workflowState: WorkflowState): boolean {
    const readyTasks = workflowState.findReadyTasks();
    if (readyTasks.length === 0) {
      return false;
    }

    // Emit ready events for all ready tasks
    for (const task of readyTasks) {
      // Emit the ready event - this will be caught by this service or another instance
      this.eventBus.emit(
        EventFactory.createTaskReadyEvent({
          taskId: task.id,
          taskRunId: task.context.taskRunId,
          parentTaskRunId: task.context.parentTaskRunId,
          rootTaskRunId: task.context.rootTaskRunId,
          taskType: task.getTaskType(),
        })
      );
    }

    return readyTasks.length > 0;
  }

  /**
   * Execute a root workflow task
   */
  private async executeRootTask(task: Task<any, any>): Promise<void> {
    try {
      // Emit TASK_STARTED event for the root task itself
      await this.eventBus.emit(
        EventFactory.createTaskStartedEvent({
          taskId: task.id,
          taskRunId: task.context.taskRunId,
          parentTaskRunId: task.context.taskRunId, // Root task is its own parent
          rootTaskRunId: task.context.rootTaskRunId,
          taskType: task.getTaskType(),
          taskConfig: {
            inputs: Object.entries(task.inputs).map(
              ([paramName, paramInput]) => ({
                valueId: `${task.id}_${paramName}`,
                parameterName: paramName,
                description: `Parameter ${paramName} for root task`,
                value: paramInput,
              })
            ),
            outputs: [],
          },
        })
      );

      // Create an empty execution context for the root task
      const executionContext: ExecutionContext = {
        args: {},
        taskOutputs: new Map(),
      };

      // If there are static values in the inputs, add them to the args
      if (task.inputs) {
        for (const [paramName, paramInput] of Object.entries(task.inputs)) {
          // Handle direct string values (not references)
          if (typeof paramInput === "string" && !isReference(paramInput)) {
            executionContext.args[paramName] = paramInput;
          }
          // Handle non-string values (numbers, booleans, arrays, objects)
          else if (typeof paramInput !== "string") {
            executionContext.args[paramName] = paramInput;
          }
        }
      }

      // Execute the workflow task with the execution context
      await task.execute(executionContext);
    } catch (error) {
      this.logger.error(
        {
          err: error,
          taskRunId: task.context.taskRunId,
          taskType: task.getTaskType(),
        },
        "Root task execution error"
      );

      // No need to emit TASK_FAILED here as WorkflowTask will emit it itself
      throw error;
    }
  }

  /**
   * Execute a workflow with configuration and arguments
   */
  private async executeWorkflowWithConfig(
    workflowId: string,
    config: WorkflowConfig,
    args: Record<string, any> = {}
  ): Promise<any> {
    try {
      // Validate workflow configuration schema and references
      this.workflowValidator.validateWorkflow(config);

      // Validate execution structure with concrete arguments
      this.workflowValidator.validateWorkflowInstance(config, args);

      // Create a task context for the root workflow task
      const rootTaskRunId = generateUUID();
      const taskContext: TaskContext = {
        taskRunId: rootTaskRunId,
        rootTaskRunId: rootTaskRunId,
      };

      // Create a workflow task with the configuration
      const workflowTask = new WorkflowTask(
        workflowId,
        {
          workflowConfig: config,
          inputs: args,
        },
        taskContext,
        this.eventBus,
        this.taskFactory,
        this.workflowValidator,
        this.workflowStateRegistry
      );

      // Execute the root workflow task
      await this.executeRootTask(workflowTask);

      // Return the task run information
      try {
        // Add a small delay to ensure database operations have completed
        // This helps with race conditions where task is completed but DB writes are async
        await new Promise((resolve) => setTimeout(resolve, 1000));

        // Try to fetch the task run a few times if initially not found
        let attempts = 0;
        let taskRun;

        while (attempts < 5) {
          try {
            taskRun = await db.getTaskRun(rootTaskRunId);
            if (taskRun) break;
          } catch (fetchError) {
            this.logger.warn(
              { err: fetchError, attempt: attempts + 1, rootTaskRunId },
              "Failed to fetch task run"
            );
          }

          // Wait between retries with increasing delay
          const delayMs = 500 * Math.pow(2, attempts); // Exponential backoff
          this.logger.info(
            { delayMs, attempt: attempts + 1, rootTaskRunId },
            "Retrying fetch after delay"
          );
          await new Promise((resolve) => setTimeout(resolve, delayMs));
          attempts++;
        }

        // Always return just the ID as a string to satisfy the GraphQL schema
        return rootTaskRunId;
      } catch (error) {
        this.logger.error(
          { err: error },
          `Failed to retrieve task run details for ${rootTaskRunId}`
        );
        // Return just the ID as a fallback to prevent GraphQL errors
        return rootTaskRunId;
      }
    } catch (error) {
      if (error instanceof WorkflowValidationError) {
        throw error; // Re-throw validation errors
      }

      throw new WorkflowExecutionError(
        `Failed to execute workflow: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }
  }

  /**
   * Execute a workflow by ID with arguments
   */
  public async executeWorkflow(
    workflowId: string,
    args: Record<string, any> = {}
  ): Promise<any> {
    try {
      // Fetch the workflow from the database
      const workflow = await db.getWorkflow(workflowId);

      if (!workflow) {
        throw new WorkflowValidationError(`Workflow ${workflowId} not found`);
      }

      // Execute the workflow with its config
      const workflowConfig = JSON.parse(workflow.workflow).workflowConfig;
      return await this.executeWorkflowWithConfig(
        workflowId,
        workflowConfig,
        args
      );
    } catch (error) {
      throw new WorkflowExecutionError(
        `Failed to execute workflow ${workflowId}: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }
  }
}
