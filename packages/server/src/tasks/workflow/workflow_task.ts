import { Task, TaskContext } from "../task";
import { WorkflowTaskInput, WorkflowTaskOutput } from "./workflow_schemas";
import {
  TaskType,
  TaskInputs,
  TaskConfig,
  WorkflowConfig,
} from "../../../../shared/types";
import * as crypto from "crypto";
import {
  EventBus,
  EventType,
  TaskCompletedEvent,
  TaskFailedEvent,
  EventFactory,
  TaskDeadlockedEvent,
} from "../../events";
import { WorkflowState } from "../../workflows/workflow_state";
import { WorkflowValidator } from "../../workflows/validation/workflow_validator";

// Type for the task factory to avoid circular dependency
type TaskFactoryLike = {
  createTask(config: TaskConfig, context: TaskContext): Task<any, any>;
  // For compatibility with the new reference-based system
  createTasks?(config: WorkflowConfig, context: TaskContext): Task<any, any>[];
};

// Helper function to create tasks from a factory and config
function createTasksFromConfig(
  factory: TaskFactoryLike,
  taskConfigs: TaskConfig[],
  parentTaskRunId: string | undefined,
  rootTaskRunId: string
): Task<any, any>[] {
  return taskConfigs.map((config) =>
    factory.createTask(config, {
      taskRunId: crypto.randomUUID(),
      parentTaskRunId,
      rootTaskRunId,
    })
  );
}

/**
 * WorkflowTask executes a workflow. This allows for composition of
 * workflows and enables complex workflow patterns.
 */
export class WorkflowTask extends Task<WorkflowTaskInput, WorkflowTaskOutput> {
  // Store active workflow states
  private static activeWorkflows: Map<string, WorkflowState> = new Map();

  constructor(
    id: string,
    inputs: TaskInputs,
    context: TaskContext,
    private readonly eventBus: EventBus,
    private readonly taskFactory: TaskFactoryLike,
    private readonly workflowValidator: WorkflowValidator = new WorkflowValidator()
  ) {
    super(id, inputs, context);
  }

  getTaskType(): TaskType {
    return TaskType.WORKFLOW;
  }

  /**
   * Get an active workflow state
   */
  public static getWorkflowState(
    workflowRunId: string
  ): WorkflowState | undefined {
    return WorkflowTask.activeWorkflows.get(workflowRunId);
  }

  /**
   * Execute the workflow with the provided inputs
   */
  async run(inputs: WorkflowTaskInput): Promise<WorkflowTaskOutput> {
    console.log(`[WorkflowTask ${this.id}] Starting execution of workflow`);

    try {
      // Get the workflow configuration from inputs
      if (!inputs.workflowConfig) {
        throw new Error("Missing required workflow configuration");
      }

      // Get the workflow inputs - already resolved by execute()
      const workflowArgs = inputs.inputs || {};

      console.log(
        `[WorkflowTask ${this.id}] Executing workflow with arguments`
      );

      // Validate the workflow and its arguments
      this.workflowValidator.validateWorkflow(inputs.workflowConfig);

      // TODO: Validate the workflow dependencies, etc. given the inputs

      // Create tasks from config using the helper function, passing the appropriate context
      const tasks = createTasksFromConfig(
        this.taskFactory,
        inputs.workflowConfig.tasks,
        this.context.taskRunId, // set the parent task run id to the current task run id
        this.context.rootTaskRunId
      );

      // Create and initialize workflow state
      const workflowState = new WorkflowState(
        inputs.workflowConfig,
        tasks,
        this.context.taskRunId
      );

      // Set inputs and setup task dependencies
      workflowState.setInputs(workflowArgs);
      workflowState.setupTaskDependencies();

      // Store the workflow state in active workflows
      WorkflowTask.activeWorkflows.set(this.context.taskRunId, workflowState);

      // Register event handlers first, then start executing tasks
      const cleanup = this.registerEventHandlers();

      try {
        // Start executing tasks that are ready to run
        this.executeInitialTasks(workflowState);

        console.log(
          `[WorkflowTask ${this.id}] Waiting for child tasks to complete`
        );

        // Wait for all tasks to complete
        await this.waitForWorkflowCompletion(workflowState);

        // Get the outputs from the workflow state
        const outputs = workflowState.getOutputs();

        console.log(
          `[WorkflowTask ${this.id}] Workflow execution completed successfully with outputs`
        );

        // Emit a task completed event for the workflow task itself
        await this.eventBus.emit(
          EventFactory.createTaskCompletedEvent({
            taskRunId: this.context.taskRunId,
            parentTaskRunId: this.context.taskRunId, // Root task is its own parent
            taskType: this.getTaskType(),
            outputs: [outputs], // Wrap the outputs in an array as expected by the event
          })
        );

        // Return the workflow outputs directly as an object
        return outputs;
      } finally {
        // Always clean up event handlers
        cleanup();
      }
    } catch (error) {
      // Clean up workflow state in case of error
      WorkflowTask.activeWorkflows.delete(this.context.taskRunId);

      console.error(
        `[WorkflowTask ${this.id}] Workflow execution failed:`,
        error
      );

      // Emit a task failed event for the workflow task itself
      await this.eventBus.emit(
        EventFactory.createTaskFailedEvent({
          taskRunId: this.context.taskRunId,
          parentTaskRunId: this.context.taskRunId, // Root task is its own parent
          taskType: this.getTaskType(),
          error: error instanceof Error ? error.message : String(error),
        })
      );

      throw new Error(
        `Workflow execution failed: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  /**
   * Register all event handlers for this workflow execution
   * Returns a cleanup function to remove the handlers
   */
  private registerEventHandlers(): () => void {
    // Register event listeners
    this.eventBus.on(EventType.TASK_COMPLETED, this.onTaskCompleted.bind(this));
    this.eventBus.on(EventType.TASK_FAILED, this.onTaskFailed.bind(this));
    this.eventBus.on(
      EventType.TASK_DEADLOCKED,
      this.onWorkflowDeadlocked.bind(this)
    );

    // Return cleanup function to remove listeners
    return () => {
      this.eventBus.off(
        EventType.TASK_COMPLETED,
        this.onTaskCompleted.bind(this)
      );
      this.eventBus.off(EventType.TASK_FAILED, this.onTaskFailed.bind(this));
      this.eventBus.off(
        EventType.TASK_DEADLOCKED,
        this.onWorkflowDeadlocked.bind(this)
      );
    };
  }

  /**
   * Execute tasks that are ready to run initially
   */
  private executeInitialTasks(workflowState: WorkflowState): void {
    const readyTasks = workflowState.findReadyTasks();

    if (readyTasks.length === 0) {
      throw new Error(
        `[WorkflowTask ${this.id}] No ready tasks found for workflow`
      );
    }

    for (const task of readyTasks) {
      // Just get the task type directly from the task
      // const taskDef = workflowState.getTaskDefinition(task.id);
      const params = {
        taskId: task.id,
        taskRunId: task.context.taskRunId,
        rootTaskRunId: this.context.rootTaskRunId,
        taskType: task.getTaskType(),
        parentTaskRunId: task.context.parentTaskRunId,
      };

      // Emit task ready event without awaiting to allow parallel execution
      this.eventBus
        .emit(EventFactory.createTaskReadyEvent(params))
        .catch((error) => {
          console.error(
            `[WorkflowTask ${this.id}] Error emitting ready event for task ${task.id}:`,
            error
          );
        });
    }
  }

  /**
   * Wait for all workflow tasks to complete
   */
  private async waitForWorkflowCompletion(
    workflowState: WorkflowState
  ): Promise<void> {
    // If we have no child tasks, resolve immediately
    if (workflowState.getTasks().length === 0) {
      console.log(
        `[WorkflowTask ${this.id}] No child tasks found, resolving immediately`
      );
      return;
    }

    return new Promise<void>((resolve, reject) => {
      this.resolveFn = resolve;
      this.rejectFn = reject;
    });
  }

  // Store promise resolution functions to be called by event handlers
  private resolveFn: (() => void) | null = null;
  private rejectFn: ((error: Error) => void) | null = null;

  /**
   * Handle task completed events
   */
  private async onTaskCompleted(event: TaskCompletedEvent): Promise<void> {
    // Check if this is a child task of our workflow
    // Make sure to only process events for this specific workflow
    if (event.parentTaskRunId === this.context.taskRunId) {
      console.log(
        `[WorkflowTask ${this.id}] Child task ${event.taskRunId} completed`
      );

      const workflowState = WorkflowTask.activeWorkflows.get(
        this.context.taskRunId
      );
      if (!workflowState) {
        console.error(
          `[WorkflowTask ${this.id}] Workflow state not found for task ${event.taskRunId}`
        );
        return;
      }

      // Check if workflow is complete
      if (workflowState.isComplete() && this.resolveFn) {
        this.resolveFn();
      }
    }
  }

  /**
   * Handle task failed events
   */
  private async onTaskFailed(event: TaskFailedEvent): Promise<void> {
    // Check if this is a child task of our workflow
    // Make sure to only process events for this specific workflow
    if (event.parentTaskRunId === this.context.taskRunId && this.rejectFn) {
      console.log(
        `[WorkflowTask ${this.id}] Child task ${event.taskRunId} failed: ${event.error}`
      );

      // If any child task fails, reject the promise
      this.rejectFn(new Error(`Child task failed: ${event.taskRunId}`));
    }
  }

  /**
   * Handle workflow deadlocked events
   */
  private async onWorkflowDeadlocked(
    event: TaskDeadlockedEvent
  ): Promise<void> {
    if (event.taskRunId === this.context.taskRunId && this.rejectFn) {
      const workflowState = WorkflowTask.activeWorkflows.get(
        this.context.taskRunId
      );

      console.log(
        `[WorkflowTask ${this.id}] Workflow deadlocked: ${event.taskRunId}`
      );

      // We no longer have direct access to pendingTasks, just check if we have pending tasks
      const hasPendingTasks = workflowState
        ? workflowState.hasPendingTasks()
        : false;

      this.rejectFn(
        new Error(
          `Workflow deadlocked: ${event.taskRunId}. Has pending tasks: ${hasPendingTasks}`
        )
      );
    }
  }
}
