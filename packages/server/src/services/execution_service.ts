import { db } from "../db/database";
import { TaskFactory } from "../workflows/workflow_factory";
import { WorkflowValidationError, WorkflowExecutionError } from "../errors";
import { mapWorkflowRun } from "../graphql/mappers";
import { TaskRun, TaskStatus, TaskType, Value, ParameterValue } from "../../../shared/types";
import { WorkflowRun } from "../graphql/generated/graphql";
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
import { WorkflowTask } from "../tasks/workflow/workflow_task";
import { ExecutionContext } from "../utils/reference_resolver";
import { convertLegacyWorkflow } from "../workflows/workflow_converter";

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
    const task = workflowState.getTask(event.taskRunId);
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
        `[ExecutionService] Task run ${event.taskRunId} not found in workflow run ${event.parentTaskRunId}`
      );
    }
  }

  /**
   * Handles task completed events, which are emitted when a task has finished execution.
   */
  private async handleTaskCompleted(event: TaskCompletedEvent): Promise<void> {
    if (!event.parentTaskRunId) {
      console.log(
        `[ExecutionService] No parent task run ID found for task run ${event.taskRunId}`
      );
      return;
    }

    const workflowState = WorkflowTask.getWorkflowState(event.parentTaskRunId);
    if (!workflowState) {
      console.warn(
        `[ExecutionService] No workflow state found for parent task run ${event.parentTaskRunId} of task run ${event.taskRunId}`
      );
      return;
    }

    console.log(
      `[ExecutionService] Task ${event.taskRunId} completed in workflow run ${event.parentTaskRunId}`
    );

    try {
      // Get the existing task run that represents the workflow
      const taskRun = await db.getTaskRun(event.parentTaskRunId);
      if (!taskRun) {
        console.warn(`Task run ${event.parentTaskRunId} not found in database`);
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
        `[ExecutionService] Error updating parent task run ${event.parentTaskRunId} of task run ${event.taskRunId}.`,
        error
      );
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
      // Mark task as running in workflow state
      workflowState.markTaskAsRunning(task.context.taskRunId);

      console.log(
        `[ExecutionService] Executing task ${task.context.taskRunId} in parent task run ${task.context.parentTaskRunId}`
      );

      // Create inputs object for event - convert references to taskConfig format for now
      // This maintains backward compatibility with existing event handlers
      const inputsForEvent = task.inputs ? Object.entries(task.inputs).map(([paramName, paramInput]) => {
        if ("type" in paramInput && paramInput.type === 'value') {
          return {
            valueId: `${task.id}_${paramName}`,
            parameterName: paramName,
            description: `Static value for ${paramName}`,
            value: (paramInput as ParameterValue).value
          };
        } else {
          return {
            valueId: `${task.id}_${paramName}_ref`,
            parameterName: paramName,
            description: `Reference parameter ${paramName}`,
            value: undefined
          };
        }
      }) : [];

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
            outputs: [] // We'll determine outputs after execution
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
      const normalizedResult = typeof result === 'object' && result !== null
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
          outputs: [normalizedResult], // Wrap in array to satisfy the event type
        })
      );

      // Find and emit events for newly ready tasks
      const tasksEmitted = this.findAndEmitReadyTasks(workflowState);

      if (!tasksEmitted && workflowState.hasPendingTasks()) {
        console.warn(
          `[ExecutionService] No tasks emitted for workflow run ${workflowState.workflowRunId} but there are still pending tasks.`
        );

        // Check for potential deadlock
        await this.eventBus.emit(
          EventFactory.createTaskDeadlockedEvent({
            taskRunId: workflowState.workflowRunId,
          })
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
          taskType: task.getTaskType(),
          error: error instanceof Error ? error.message : String(error),
        })
      );
    }
  }

  /**
   * Find tasks that are ready to run and emit events for them
   * @returns true if any tasks were emitted, false otherwise
   */
  private findAndEmitReadyTasks(workflowState: WorkflowState): boolean {
    console.log(`[ExecutionService] Finding ready tasks...`);
    const readyTasks = workflowState.findReadyTasks();
    console.log(`[ExecutionService] Found ${readyTasks.length} ready tasks`);

    // Emit events for each ready task
    for (const task of readyTasks) {
      const params = {
        taskId: task.id,
        taskRunId: task.context.taskRunId,
        rootTaskRunId: task.context.rootTaskRunId,
        taskType: task.getTaskType(),
        parentTaskRunId: task.context.parentTaskRunId,
      };

      // Emit task ready event
      this.eventBus.emit(EventFactory.createTaskReadyEvent(params));
    }

    return readyTasks.length > 0;
  }

  async executeWorkflow(id: string, inputs: any[] = []): Promise<string> {
    try {
      // Read the workflow from database
      const entry = await db.getWorkflow(id);
      if (!entry) {
        throw new Error(`Workflow with id ${id} not found`);
      }

      const workflow = JSON.parse(entry.workflow);
      const workflowRunId = generateUUID();

      // Create task context for the root workflow task
      const taskContext: TaskContext = {
        rootTaskRunId: workflowRunId,
        taskRunId: workflowRunId,
        parentTaskRunId: undefined,
      };

      // Create reference-based inputs for the WorkflowTask
      const taskInputs = {
        workflowConfig: {
          type: 'value' as const,
          value: workflow.workflowConfig
        },
        inputs: {
          type: 'value' as const,
          value: inputs
        }
      };

      // Create a WorkflowTask to execute the workflow with context
      const rootWorkflowTask = new WorkflowTask(
        id, // Use workflow id as the task id
        taskInputs,
        taskContext,
        this.eventBus,
        this.taskFactory,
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
      // Convert inputs for event for backward compatibility
      const inputsForEvent = task.inputs ? Object.entries(task.inputs).map(([paramName, paramInput]) => {
        if ("type" in paramInput && paramInput.type === 'value') {
          return {
            valueId: `${task.id}_${paramName}`,
            parameterName: paramName,
            description: `Static value for ${paramName}`,
            value: (paramInput as ParameterValue).value
          };
        } else {
          return {
            valueId: `${task.id}_${paramName}_ref`,
            parameterName: paramName,
            description: `Reference parameter ${paramName}`,
            value: undefined
          };
        }
      }) : [];
      
      // Emit task started event for the workflow itself
      await this.eventBus.emit(
        EventFactory.createTaskStartedEvent({
          taskId: task.id,
          taskRunId: task.context.taskRunId,
          parentTaskRunId: task.context.parentTaskRunId,
          rootTaskRunId: task.context.rootTaskRunId,
          taskType: TaskType.WORKFLOW,
          taskConfig: {
            inputs: inputsForEvent,
            outputs: []
          },
        })
      );

      // Create an empty execution context for the root task
      const executionContext: ExecutionContext = {
        args: {},
        taskOutputs: new Map()
      };

      // If there are static values in the inputs, add them to the args
      // This handles the case where workflow config and inputs are passed in
      if (task.inputs) {
        for (const [paramName, paramInput] of Object.entries(task.inputs)) {
          if ("type" in paramInput && paramInput.type === 'value') {
            executionContext.args[paramName] = (paramInput as ParameterValue).value;
          }
        }
      }

      // Execute the workflow task with the execution context
      await task.execute(executionContext);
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
