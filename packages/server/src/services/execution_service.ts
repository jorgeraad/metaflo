import { db } from "../db/database";
import { WorkflowValidationError, WorkflowExecutionError } from "../errors";
import { 
  TaskStatus, 
  TaskType,
  WorkflowConfigNew,
  ParameterValue,
  TaskRun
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
import { ExecutionContext } from "../utils/reference_resolver";

/**
 * Service for executing workflows using reference-based parameters
 */
export class ExecutionService {
  constructor(
    private readonly taskFactory: TaskFactory,
    private readonly eventBus: EventBus,
    private readonly workflowValidator: WorkflowValidator
  ) {
    // Register for unified task events
    this.eventBus.on(EventType.TASK_READY, this.handleTaskReady.bind(this));
    this.eventBus.on(EventType.TASK_COMPLETED, this.handleTaskCompleted.bind(this));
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
      this.executeTask(task, workflowState).catch((error: Error) => {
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

      // Create inputs object for event
      const inputsForEvent = Object.entries(task.inputs).map(([paramName, paramInput]) => {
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
      });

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
          outputs: Array.isArray(normalizedResult) ? normalizedResult : [normalizedResult],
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

  /**
   * Executes a workflow by ID, with the given inputs.
   * 
   * @param id Workflow ID
   * @param inputs Workflow inputs as an object
   * @returns Workflow run ID
   */
  async executeWorkflow(id: string, inputs: Record<string, any> = {}): Promise<string> {
    try {
      // Read the workflow from database
      const entry = await db.getWorkflow(id);
      if (!entry) {
        throw new Error(`Workflow with id ${id} not found`);
      }

      const workflow = JSON.parse(entry.workflow);
      const workflowRunId = generateUUID();
      
      // Extract the workflow config
      const workflowConfig = workflow.workflowConfig || workflow;
      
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
          value: workflowConfig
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

      // Create a task run in the database
      const taskRun: TaskRun = {
        id: workflowRunId,
        taskId: id,
        taskType: TaskType.WORKFLOW,
        status: TaskStatus.PENDING,
        startedAt: new Date().toISOString(),
        rootTaskRunId: workflowRunId
      };
      
      await db.createTaskRun(
        workflowRunId,
        workflowRunId, // rootTaskRunId
        id, // taskId
        taskRun
      );

      // Execute the workflow task
      try {
        await this.executeRootTask(rootWorkflowTask);
      } catch (error) {
        console.error(`[ExecutionService] Error executing workflow: ${error}`);
        
        // Get existing task run
        const existingRun = await db.getTaskRun(workflowRunId);
        if (existingRun) {
          // Update task run status to failed
          existingRun.status = TaskStatus.FAILED;
          existingRun.error = error instanceof Error ? error.message : String(error);
          existingRun.completedAt = new Date().toISOString();
          
          await db.updateTaskRun(workflowRunId, existingRun);
        }
        
        throw error;
      }
      
      return workflowRunId;
    } catch (error) {
      throw new WorkflowExecutionError(
        `Error executing workflow ${id}: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  /**
   * Execute a root workflow task
   */
  private async executeRootTask(task: Task<any, any>): Promise<void> {
    try {
      // Create an empty execution context for the root task
      const executionContext: ExecutionContext = {
        args: {},
        taskOutputs: new Map()
      };

      // If there are static values in the inputs, add them to the args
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
      console.error(`[ExecutionService] Error executing root task: ${error}`);
      throw error;
    }
  }

  /**
   * Executes a workflow using the reference-based parameter system
   * @param workflowConfig Workflow configuration
   * @param inputs Workflow input arguments
   * @returns Object containing workflow output values
   */
  async executeWorkflowWithConfig(
    workflowConfig: WorkflowConfigNew,
    inputs: Record<string, any> = {}
  ): Promise<Record<string, any>> {
    // Generate unique ID for this workflow run
    const workflowRunId = generateUUID();
    
    try {
      // Validate the workflow and inputs
      this.workflowValidator.validateWorkflow(workflowConfig);
      this.workflowValidator.validateWorkflowArgs(inputs, workflowConfig);
      
      // Emit workflow started event
      await this.eventBus.emit(
        EventFactory.createTaskStartedEvent({
          taskId: workflowConfig.id,
          taskRunId: workflowRunId,
          parentTaskRunId: undefined,
          rootTaskRunId: workflowRunId,
          taskType: TaskType.WORKFLOW,
          taskConfig: {
            inputs: [], 
            outputs: []
          }
        })
      );
      
      // Create task context for workflow tasks
      const rootContext: TaskContext = {
        rootTaskRunId: workflowRunId,
        taskRunId: workflowRunId,
        parentTaskRunId: undefined
      };
      
      // Create tasks for the workflow
      const tasks = this.taskFactory.createTasks(workflowConfig, rootContext);
      
      // Create workflow state with the reference-based config
      const workflowState = new WorkflowState(workflowConfig, tasks, workflowRunId);
      
      // Set workflow inputs
      workflowState.setInputs(inputs);
      
      // Setup dependencies based on references
      workflowState.setupTaskDependencies();
      
      // Execute workflow
      await this.executeWorkflowTasks(workflowState);
      
      // Check for failures
      if (workflowState.hasFailedTasks()) {
        const failures = workflowState.getFailureReasons();
        const failureMessages = Array.from(failures.entries())
          .map(entry => {
            const [taskId, reason] = entry;
            return `Task ${taskId}: ${reason}`;
          })
          .join("; ");
        
        throw new Error(`Workflow execution failed: ${failureMessages}`);
      }
      
      // Get workflow outputs
      const outputs = workflowState.getOutputs();
      
      // Emit workflow completed event
      await this.eventBus.emit(
        EventFactory.createTaskCompletedEvent({
          taskRunId: workflowRunId,
          parentTaskRunId: undefined,
          taskType: TaskType.WORKFLOW,
          outputs: [outputs]
        })
      );
      
      return outputs;
    } catch (error) {
      // Emit workflow failed event
      const errorMessage = error instanceof Error ? error.message : String(error);
      await this.eventBus.emit(
        EventFactory.createTaskFailedEvent({
          taskRunId: workflowRunId,
          parentTaskRunId: workflowRunId, // Root workflow is its own parent in the event system
          taskType: TaskType.WORKFLOW,
          error: errorMessage
        })
      );
      
      throw error;
    }
  }
  
  /**
   * Executes all tasks in a workflow according to their dependencies
   * @param workflowState Current workflow state
   */
  private async executeWorkflowTasks(workflowState: WorkflowState): Promise<void> {
    // Keep executing tasks until workflow is complete
    while (!workflowState.isComplete()) {
      // Find tasks that are ready to run
      const readyTasks = workflowState.findReadyTasks();
      
      if (readyTasks.length === 0) {
        if (workflowState.hasRunningTasks()) {
          // Wait for running tasks to complete
          await new Promise(resolve => setTimeout(resolve, 100));
          continue;
        } else if (workflowState.hasPendingTasks()) {
          // No ready tasks and nothing running but still has pending tasks - deadlock
          throw new Error("Deadlock detected: pending tasks with no ready tasks");
        } else {
          // No ready tasks, nothing running, and no pending tasks - we're done
          break;
        }
      }
      
      // Run all ready tasks in parallel
      await Promise.all(
        readyTasks.map((task: Task<any, any>) => this.executeTask(task, workflowState))
      );
    }
  }
}