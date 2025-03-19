import { db } from "../db/database";
import { TaskFactory } from "../workflows/workflow_factory";
import { WorkflowValidationError, WorkflowExecutionError } from "../errors";
import { mapWorkflowRun } from "../graphql/mappers";
import { TaskRun, TaskStatus, TaskType } from "../../../shared/types";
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

export class ExecutionService {
  private activeWorkflows: Map<string, WorkflowState> = new Map();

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
    const workflowState = this.activeWorkflows.get(event.workflowRunId);
    if (!workflowState) {
      console.warn(
        `[ExecutionService] No active workflow found for run ID: ${event.workflowRunId}`
      );
      return;
    }

    console.log(
      `[ExecutionService] Starting task ${event.taskId} in workflow run ${event.workflowRunId}`
    );

    // Get the task from the workflow state
    const task = workflowState.pendingTasks.get(event.taskId);
    if (task) {
      // Execute the task
      await this.executeTask(task, workflowState);
    } else {
      console.warn(
        `[ExecutionService] Task ${event.taskId} not found in workflow run ${event.workflowRunId}`
      );
    }
  }

  /**
   * Handles task completed events, which are emitted when a task has finished execution.
   */
  private async handleTaskCompleted(event: TaskCompletedEvent): Promise<void> {
    const workflowState = this.activeWorkflows.get(event.workflowRunId);
    if (!workflowState) {
      console.warn(
        `[ExecutionService] No active workflow found for run ID: ${event.workflowRunId}`
      );
      return;
    }

    console.log(
      `[ExecutionService] Task ${event.taskId} completed in workflow run ${event.workflowRunId}`
    );

    // If this is a workflow-level task completion, update the task run
    if (event.taskId === event.workflowRunId) {
      try {
        // Get the existing task run that represents the workflow
        const taskRun = await db.getTaskRun(event.workflowRunId);
        if (!taskRun) {
          console.warn(`Task run ${event.workflowRunId} not found in database`);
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
        await db.updateTaskRun(event.workflowRunId, taskRun);

        console.log(
          `Updated task run ${event.workflowRunId} to COMPLETED status`
        );
      } catch (error) {
        console.error(`Error updating task run ${event.workflowRunId}:`, error);
      }
    }

    // Check if workflow is complete
    if (workflowState.isComplete()) {
      // If workflow is complete, remove it from active workflows
      this.activeWorkflows.delete(event.workflowRunId);
      console.log(
        `[ExecutionService] All tasks complete for workflow run ${event.workflowRunId}`
      );
    }
  }

  /**
   * Handles task failed events, which are emitted when a task has failed execution.
   */
  private async handleTaskFailed(event: TaskFailedEvent): Promise<void> {
    const workflowState = this.activeWorkflows.get(event.workflowRunId);
    if (!workflowState) {
      console.warn(
        `[ExecutionService] No active workflow found for run ID: ${event.workflowRunId}`
      );
      return;
    }

    console.log(
      `[ExecutionService] Task ${event.taskId} failed in workflow run ${event.workflowRunId}: ${event.error}`
    );

    // If this is a workflow-level task failure, update the task run
    if (event.taskId === event.workflowRunId) {
      try {
        // Get the existing task run that represents the workflow
        const taskRun = await db.getTaskRun(event.workflowRunId);
        if (!taskRun) {
          console.warn(`Task run ${event.workflowRunId} not found in database`);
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
        await db.updateTaskRun(event.workflowRunId, taskRun);

        console.log(`Updated task run ${event.workflowRunId} to FAILED status`);
      } catch (error) {
        console.error(`Error updating task run ${event.workflowRunId}:`, error);
      }
    } else {
      // For non-workflow task failures, fail the workflow
      await this.eventBus.emit(
        EventFactory.createTaskFailedEvent({
          taskId: workflowState.workflowRunId, // Use workflow ID as task ID for root task
          workflowRunId: workflowState.workflowRunId,
          taskType: TaskType.WORKFLOW,
          error: `Workflow failed due to failed task: ${event.taskId} - ${event.error}`,
        })
      );
    }

    // Remove from active workflows
    this.activeWorkflows.delete(event.workflowRunId);
    console.log(
      `[ExecutionService] Workflow run ${event.workflowRunId} failed due to task ${event.taskId}`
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
      // Set the task context with the workflow run ID and parent task ID
      const taskContext: TaskContext = {
        workflowRunId: workflowState.workflowRunId,
      };

      // For tasks within a workflow (not the root task), set the workflow run ID as the parent
      if (task.id !== workflowState.workflowRunId) {
        taskContext.parentTaskRunId = workflowState.workflowRunId;
      }

      task.setContext(taskContext);

      // Mark task as running in workflow state
      workflowState.markTaskAsRunning(task.id);

      console.log(
        `[ExecutionService] Executing task ${task.id} in workflow run ${workflowState.workflowRunId}`
      );

      // Emit task started event
      await this.eventBus.emit(
        EventFactory.createTaskStartedEvent({
          taskId: task.id,
          workflowRunId: workflowState.workflowRunId,
          taskType: workflowState.getTaskDefinition(task.id)?.type || "unknown",
          taskConfig: {
            inputs: task.inputParameterMappings,
            outputs: task.outputParameterMappings,
          },
          parentTaskRunId: task.getParentTaskRunId(),
        })
      );

      // Execute the task
      const result = await task.execute(workflowState.valueStore);

      // Update the workflow state with the task results
      workflowState.completeTask(task.id, result);

      // Emit task completed event
      await this.eventBus.emit(
        EventFactory.createTaskCompletedEvent({
          taskId: task.id,
          workflowRunId: workflowState.workflowRunId,
          taskType: workflowState.getTaskDefinition(task.id)?.type || "unknown",
          outputs: result,
        })
      );

      // Find and emit events for newly ready tasks
      this.findAndEmitReadyTasks(workflowState);

      // Check if workflow is complete
      if (workflowState.isComplete()) {
        await this.completeWorkflow(workflowState);
      }
    } catch (error) {
      console.error(
        `[ExecutionService] Error executing task ${task.id}:`,
        error
      );

      // Mark task as failed in workflow state
      workflowState.failTask(task.id);

      // Emit task failed event
      await this.eventBus.emit(
        EventFactory.createTaskFailedEvent({
          taskId: task.id,
          workflowRunId: workflowState.workflowRunId,
          taskType: workflowState.getTaskDefinition(task.id)?.type || "unknown",
          error: error instanceof Error ? error.message : String(error),
        })
      );

      // Find more ready tasks in case the workflow can continue
      this.findAndEmitReadyTasks(workflowState);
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
      const taskDef = workflowState.getTaskDefinition(task.id);
      const taskType = taskDef?.type || "unknown";
      const params = {
        taskId: task.id,
        workflowRunId: workflowState.workflowRunId,
        taskType: taskType,
        parentTaskRunId:
          task.id !== workflowState.workflowRunId
            ? workflowState.workflowRunId
            : undefined,
      };

      // Emit task ready event
      this.eventBus.emit(EventFactory.createTaskReadyEvent(params));
    }
  }

  /**
   * Complete the workflow by emitting completion event
   */
  private async completeWorkflow(workflowState: WorkflowState): Promise<void> {
    console.log(`[ExecutionService] Workflow complete, preparing outputs`);

    try {
      // Get final outputs
      const outputs = workflowState.getOutputs();

      // Emit task completion event for the workflow itself
      await this.eventBus.emit(
        EventFactory.createTaskCompletedEvent({
          taskId: workflowState.workflowRunId, // Use workflow ID as task ID for root task
          workflowRunId: workflowState.workflowRunId,
          taskType: TaskType.WORKFLOW,
          outputs: outputs,
        })
      );
    } catch (error) {
      console.error(`[ExecutionService] Error completing workflow:`, error);

      // Emit task failure event for the workflow itself
      await this.eventBus.emit(
        EventFactory.createTaskFailedEvent({
          taskId: workflowState.workflowRunId, // Use workflow ID as task ID for root task
          workflowRunId: workflowState.workflowRunId,
          taskType: TaskType.WORKFLOW,
          error: error instanceof Error ? error.message : String(error),
        })
      );
    }
  }

  async executeWorkflow(id: string, inputs: any[] = []): Promise<TaskRun> {
    const entry = await db.getWorkflow(id);
    if (!entry) {
      throw new Error(`Workflow with id ${id} not found`);
    }

    const workflow = JSON.parse(entry.workflow);

    try {
      // Create a new workflow run
      const workflowRunId = crypto.randomUUID();
      const taskRun: TaskRun = {
        id: workflowRunId,
        taskId: id,
        taskType: TaskType.WORKFLOW,
        rootTaskRunId: workflowRunId, // Root task is itself
        status: TaskStatus.RUNNING,
        startedAt: new Date().toISOString(),
      };

      // Save the initial workflow run
      await db.createTaskRun(
        taskRun.id,
        taskRun.rootTaskRunId,
        taskRun.taskId,
        taskRun
      );

      // Convert inputs to the format expected by the workflow
      const workflowInputs = (inputs || []).map((input) => ({
        metadata: {
          id: input.metadata.id,
          description: input.metadata.description,
        },
        value: input.value,
      }));

      // Validate workflow configuration and inputs
      this.workflowValidator.validateWorkflow(workflow.workflowConfig);
      this.workflowValidator.validateWorkflowInputs(
        workflowInputs,
        workflow.workflowConfig.inputs,
        workflow.workflowConfig.tasks
      );

      // Create tasks from config
      const tasks = workflow.workflowConfig.tasks.map((taskDef: any) =>
        this.taskFactory.createTask(taskDef)
      );

      // Create and initialize workflow state
      const workflowState = new WorkflowState(
        workflow.workflowConfig,
        tasks,
        workflowRunId
      );

      // Set inputs and setup task dependencies
      workflowState.setInputs(workflowInputs);
      workflowState.setupTaskDependencies();

      // Store the workflow state in active workflows
      this.activeWorkflows.set(workflowRunId, workflowState);

      // Emit task started event for the workflow itself
      await this.eventBus.emit(
        EventFactory.createTaskStartedEvent({
          taskId: workflowRunId, // Root task ID is the same as workflowRunId
          workflowRunId: workflowRunId,
          taskType: TaskType.WORKFLOW,
          taskConfig: {
            inputs: workflowInputs,
            // No output mappings for the root workflow task
          },
          // No parent task for the root workflow task
        })
      );

      // Find initially ready tasks and emit events for them
      const readyTasks = workflowState.findReadyTasks();
      for (const task of readyTasks) {
        const taskDef = workflowState.getTaskDefinition(task.id);
        const params = {
          taskId: task.id,
          workflowRunId: taskRun.id,
          taskType: taskDef?.type || "unknown",
          parentTaskRunId:
            task.id !== workflowState.workflowRunId
              ? workflowState.workflowRunId
              : undefined,
        };

        // Emit task ready event
        await this.eventBus.emit(EventFactory.createTaskReadyEvent(params));
      }

      // Return the task run immediately
      return taskRun;
    } catch (error) {
      return this._handleExecutionError(error);
    }
  }

  private _handleExecutionError(error: any): never {
    if (error instanceof WorkflowValidationError) {
      throw new Error(`Workflow validation error: ${error.message}`);
    } else if (error instanceof WorkflowExecutionError) {
      throw new Error(`Workflow execution error: ${error.message}`);
    } else {
      throw new Error(`Error running workflow: ${error}`);
    }
  }
}
