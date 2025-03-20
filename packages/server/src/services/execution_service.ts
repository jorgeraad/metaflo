import { db } from "../db/database";
import { TaskFactory } from "../workflows/workflow_factory";
import { WorkflowValidationError, WorkflowExecutionError } from "../errors";
import { mapWorkflowRun } from "../graphql/mappers";
import { TaskRun, TaskStatus, TaskType, Value } from "../../../shared/types";
import { WorkflowRun } from "../graphql/generated/graphql";
import * as crypto from "crypto";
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
import { WorkflowTask } from "../tasks/workflow/workflow_task";

export class ExecutionService {
  constructor(
    private readonly taskFactory: TaskFactory,
    private readonly eventBus: EventBus,
    private readonly workflowValidator: WorkflowValidator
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
    // For root workflow tasks, we don't need to do anything here
    // as they're handled separately in executeWorkflow
    if (event.taskId === event.rootTaskRunId) {
      return;
    }

    console.log(
      `[ExecutionService] Received TASK_READY event for task run ${event.taskRunId} in workflow run ${event.parentTaskRunId}`
    );

    // First try to get the workflow state for the event's parent task run id
    let workflowState = WorkflowTask.getWorkflowState(event.parentTaskRunId!);

    if (!workflowState) {
      console.warn(
        `[ExecutionService] No active workflow found for run ID: ${event.parentTaskRunId}`
      );

      // Try looking up all active workflows to see if we can find a matching task
      console.log("[ExecutionService] Checking all active workflows for task");
      return;
    }

    console.log(
      `[ExecutionService] Starting task run ${event.taskRunId} for task ${event.taskId} in workflow run ${event.parentTaskRunId}`
    );

    // Get the task from the workflow state
    const task = workflowState.pendingTasks.get(event.taskRunId);
    if (task) {
      // Execute the task without awaiting it to allow parallel execution
      // This way, if a task is blocked (like WorkflowTask waiting for its nested workflow),
      // it won't prevent other tasks from starting
      this.executeTask(task, workflowState).catch((error) => {
        console.error(
          `[ExecutionService] Unhandled error in task run ${event.taskRunId}:`,
          error
        );
      });
    } else {
      console.warn(
        `[ExecutionService] Task run ${event.taskRunId} not found in workflow run ${event.parentTaskRunId}. Available tasks: ${Array.from(workflowState.pendingTasks.keys()).join(", ")}`
      );
    }
  }

  /**
   * Handles task completed events, which are emitted when a task has finished execution.
   */
  private async handleTaskCompleted(event: TaskCompletedEvent): Promise<void> {
    const workflowState = WorkflowTask.getWorkflowState(event.parentTaskRunId);
    if (!workflowState) {
      console.warn(
        `[ExecutionService] No active workflow found for run ID: ${event.parentTaskRunId}`
      );
      return;
    }

    console.log(
      `[ExecutionService] Task ${event.taskRunId} completed in workflow run ${event.parentTaskRunId}`
    );

    // If this is a workflow-level task completion, update the task run
    if (event.taskRunId === event.parentTaskRunId) {
      try {
        // Get the existing task run that represents the workflow
        const taskRun = await db.getTaskRun(event.parentTaskRunId);
        if (!taskRun) {
          console.warn(
            `Task run ${event.parentTaskRunId} not found in database`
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
          console.log(`Workflow execution took ${durationMs}ms`);
        }

        // Update the task run in the database
        await db.updateTaskRun(event.parentTaskRunId, taskRun);

        console.log(
          `Updated task run ${event.parentTaskRunId} to COMPLETED status`
        );
      } catch (error) {
        console.error(
          `Error updating task run ${event.parentTaskRunId}:`,
          error
        );
      }
    }

    // Check if workflow is complete
    if (workflowState.isComplete()) {
      console.log(
        `[ExecutionService] All tasks complete for workflow run ${event.parentTaskRunId}`
      );
    }
  }

  /**
   * Handles task failed events, which are emitted when a task has failed execution.
   */
  private async handleTaskFailed(event: TaskFailedEvent): Promise<void> {
    const workflowState = WorkflowTask.getWorkflowState(event.parentTaskRunId);
    if (!workflowState) {
      console.warn(
        `[ExecutionService] No active workflow found for run ID: ${event.parentTaskRunId}`
      );
      return;
    }

    console.log(
      `[ExecutionService] Task ${event.taskRunId} failed in workflow run ${event.parentTaskRunId}: ${event.error}`
    );

    // If this is a workflow-level task failure, update the task run
    if (event.taskRunId === event.parentTaskRunId) {
      try {
        // Get the existing task run that represents the workflow
        const taskRun = await db.getTaskRun(event.parentTaskRunId);
        if (!taskRun) {
          console.warn(
            `Task run ${event.parentTaskRunId} not found in database`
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
          console.log(`Failed workflow execution took ${durationMs}ms`);
        }

        // Update the task run in the database
        await db.updateTaskRun(event.parentTaskRunId, taskRun);

        console.log(
          `Updated task run ${event.parentTaskRunId} to FAILED status`
        );
      } catch (error) {
        console.error(
          `Error updating task run ${event.parentTaskRunId}:`,
          error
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

    console.log(
      `[ExecutionService] Workflow run ${event.parentTaskRunId} failed due to task ${event.taskRunId}`
    );
  }

  /**
   * Execute a task and update the workflow state
   */
  public async executeTask(
    task: Task<any, any>,
    workflowState: WorkflowState
  ): Promise<void> {
    try {
      // Task context is now passed in constructor, no need to set it here

      // Mark task as running in workflow state
      workflowState.markTaskAsRunning(task.context.taskRunId);

      console.log(
        `[ExecutionService] Executing task ${task.context.taskRunId} in workflow run ${workflowState.workflowRunId}`
      );

      // Emit task started event
      await this.eventBus.emit(
        EventFactory.createTaskStartedEvent({
          taskId: task.id,
          taskRunId: task.context.taskRunId,
          parentTaskRunId: task.context.parentTaskRunId,
          rootTaskRunId: task.context.rootTaskRunId,
          taskType: workflowState.getTaskDefinition(task.id)?.type || "unknown",
          taskConfig: {
            inputs: task.inputParameterMappings,
            outputs: task.outputParameterMappings,
          },
        })
      );

      // Execute the task
      const result = await task.execute(workflowState.valueStore);

      // Ensure results are properly formatted before updating the workflow state
      const validatedResults = Array.isArray(result) ? result : [];
      const formattedResults = validatedResults.map((item) => {
        // If the result is already a Value object with metadata, use it as is
        if (item && item.metadata && item.metadata.id) {
          return item;
        }

        // Otherwise, create a properly formatted Value object
        return {
          metadata: {
            // Try to use existing properties or default values
            id:
              item && typeof item === "object" && "valueId" in item
                ? String(item.valueId)
                : "output",
            description:
              item && typeof item === "object" && "description" in item
                ? String(item.description)
                : "Task output",
          },
          value:
            item && typeof item === "object" && "value" in item
              ? item.value
              : item,
        };
      });

      // Update the workflow state with the task results
      workflowState.completeTask(task.context.taskRunId, formattedResults);

      // Emit task completed event
      await this.eventBus.emit(
        EventFactory.createTaskCompletedEvent({
          taskRunId: task.context.taskRunId,
          parentTaskRunId: workflowState.workflowRunId,
          taskType: workflowState.getTaskDefinition(task.id)?.type || "unknown",
          outputs: formattedResults,
        })
      );

      // Find and emit events for newly ready tasks
      this.findAndEmitReadyTasks(workflowState);

      // Check if workflow is complete
      if (workflowState.isComplete()) {
        // Get final outputs
        const outputs = workflowState.getOutputs();

        // Emit task completion event for the root workflow task
        await this.eventBus.emit(
          EventFactory.createTaskCompletedEvent({
            taskRunId: workflowState.workflowRunId,
            parentTaskRunId: workflowState.workflowRunId,
            taskType: TaskType.WORKFLOW,
            outputs: outputs,
          })
        );

        console.log(
          `[ExecutionService] Workflow ${workflowState.workflowRunId} completed successfully`
        );
      }
    } catch (error) {
      console.error(
        `[ExecutionService] Task execution failed for ${task.context.taskRunId}:`,
        error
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
          taskType:
            workflowState.getTaskDefinition(task.context.taskRunId)?.type ||
            "unknown",
          error: error instanceof Error ? error.message : String(error),
        })
      );
    }
  }

  /**
   * Find tasks that are ready to run and emit events for them
   */
  private findAndEmitReadyTasks(workflowState: WorkflowState): void {
    console.log(`[ExecutionService] Finding ready tasks...`);
    const readyTasks = workflowState.findReadyTasks();
    console.log(`[ExecutionService] Found ${readyTasks.length} ready tasks`);

    // Emit events for each ready task
    for (const task of readyTasks) {
      // Find the task definition from the config
      const taskDef = workflowState.getTaskDefinition(task.context.taskRunId);
      const taskType = taskDef?.type || "unknown";
      const params = {
        taskId: task.id,
        taskRunId: task.context.taskRunId,
        rootTaskRunId: workflowState.workflowRunId,
        taskType: taskType,
        parentTaskRunId:
          task.context.taskRunId !== workflowState.workflowRunId
            ? workflowState.workflowRunId
            : undefined,
      };

      // Emit task ready event
      this.eventBus.emit(EventFactory.createTaskReadyEvent(params));
    }
  }

  async executeWorkflow(id: string, inputs: any[] = []): Promise<string> {
    try {
      // Read the workflow from database
      const entry = await db.getWorkflow(id);
      if (!entry) {
        throw new Error(`Workflow with id ${id} not found`);
      }

      const workflow = JSON.parse(entry.workflow);

      // Create input mappings for the WorkflowTask
      const inputMappings = [
        {
          valueId: "workflowConfig",
          parameterName: "workflowConfig",
          description: "Workflow configuration",
          value: workflow.workflowConfig,
        },
        {
          valueId: "inputs",
          parameterName: "inputs",
          description: "Workflow inputs",
          value: inputs,
        },
      ];

      // Create output mappings for the WorkflowTask
      const outputMappings = [
        {
          valueId: "outputs",
          parameterName: "outputs",
          description: "Workflow outputs",
        },
      ];

      const workflowRunId = crypto.randomUUID();

      // Create task context for the root workflow task
      const taskContext: TaskContext = {
        rootTaskRunId: workflowRunId,
        taskRunId: workflowRunId,
        parentTaskRunId: undefined,
      };

      // Create a WorkflowTask to execute the workflow with context
      const rootWorkflowTask = new WorkflowTask(
        id, // Use workflow id as the task id
        inputMappings,
        outputMappings,
        this.eventBus,
        this.taskFactory,
        taskContext,
        this.workflowValidator
      );

      // Execute the workflow task without awaiting its completion
      // This will start the workflow execution and return immediately
      this.executeRootWorkflowTask(rootWorkflowTask, workflowRunId).catch(
        (error) => {
          console.error(
            `[ExecutionService] Error executing root workflow task: ${error}`
          );

          // Emit task failure event directly
          this.eventBus.emit(
            EventFactory.createTaskFailedEvent({
              taskRunId: workflowRunId,
              parentTaskRunId: workflowRunId,
              taskType: TaskType.WORKFLOW,
              error: error instanceof Error ? error.message : String(error),
            })
          );
        }
      );

      return workflowRunId;
    } catch (error) {
      return this.handleExecutionError(error);
    }
  }

  /**
   * Execute a root workflow task in the background
   */
  private async executeRootWorkflowTask(
    task: Task<any, any>,
    workflowRunId: string
  ): Promise<void> {
    try {
      // Emit task started event for the workflow itself

      await this.eventBus.emit(
        EventFactory.createTaskStartedEvent({
          taskId: task.id,
          taskRunId: task.context.taskRunId,
          parentTaskRunId: task.context.parentTaskRunId,
          rootTaskRunId: task.context.rootTaskRunId,
          taskType: TaskType.WORKFLOW,
          taskConfig: {
            inputs: task.inputParameterMappings,
            outputs: task.outputParameterMappings,
          },
        })
      );
      // Create a minimal value store with just what's needed for the root task
      const valueStore = new Map<string, Value>();

      // Execute the workflow task
      await task.execute(valueStore);
    } catch (error) {
      console.error(
        `[ExecutionService] Error executing root workflow: ${error}`
      );
      throw error;
    }
  }

  private handleExecutionError(error: any): never {
    if (error instanceof WorkflowValidationError) {
      throw new Error(`Workflow validation error: ${error.message}`);
    } else if (error instanceof WorkflowExecutionError) {
      throw new Error(`Workflow execution error: ${error.message}`);
    } else {
      throw new Error(`Error running workflow: ${error}`);
    }
  }
}
