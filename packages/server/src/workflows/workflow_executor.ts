import {
  EventBus,
  EventType,
  TaskCompletedEvent,
  TaskFailedEvent,
  EventFactory,
  TaskDeadlockedEvent,
} from "../events";
import { WorkflowState } from "./workflow_state";
import { WorkflowValidator } from "./validation/workflow_validator";
import { WorkflowStateRegistry } from "./workflow_state_registry";
import { TaskType, TaskConfig, WorkflowConfig } from "../../../shared/types";
import { Task, TaskContext } from "../tasks/task";
import * as crypto from "crypto";
import logger from "../lib/logger";

// Type for the task factory to avoid circular dependency
export type TaskFactoryLike = {
  createTask(config: TaskConfig, context: TaskContext): Task<any, any>;
  // For compatibility with the new reference-based system
  createTasks?(config: WorkflowConfig, context: TaskContext): Task<any, any>[];
};

/**
 * Helper function to create tasks from config
 */
export function createTasksFromConfig(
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
 * WorkflowExecutor handles the execution of a workflow.
 * It is used by WorkflowTask and ForEachTask to run workflows.
 */
export class WorkflowExecutor {
  private logger = logger.child({
    component: "WorkflowExecutor",
    taskRunId: this.taskRunId,
  });
  private workflowState: WorkflowState | null = null;
  private resolveFn: ((value: any) => void) | null = null;
  private rejectFn: ((error: Error) => void) | null = null;
  private cleanupFn: (() => void) | null = null;

  constructor(
    private readonly taskRunId: string,
    private readonly rootTaskRunId: string,
    private readonly parentTaskRunId: string | undefined,
    private readonly workflowConfig: WorkflowConfig,
    private readonly inputs: Record<string, any>,
    private readonly eventBus: EventBus,
    private readonly taskFactory: TaskFactoryLike,
    private readonly workflowValidator: WorkflowValidator,
    private readonly workflowStateRegistry: WorkflowStateRegistry,
    private readonly onWorkflowCompleted?: (outputs: any) => void,
    private readonly onWorkflowFailed?: (error: Error) => void
  ) {
    this.logger = logger.child({
      component: "WorkflowExecutor",
      taskRunId: this.taskRunId,
    });
  }

  /**
   * Initialize and run the workflow
   */
  async execute(): Promise<any> {
    this.logger.info("Starting workflow execution");

    try {
      // Validate the workflow
      this.workflowValidator.validateWorkflow(this.workflowConfig);

      // Create tasks from config
      const tasks = createTasksFromConfig(
        this.taskFactory,
        this.workflowConfig.tasks,
        this.taskRunId, // set the parent task run id to the current task run id
        this.rootTaskRunId
      );

      // Create and initialize workflow state
      this.workflowState = new WorkflowState(
        this.workflowConfig,
        tasks,
        this.taskRunId
      );

      // Set inputs and setup task dependencies
      this.workflowState.setInputs(this.inputs);
      this.workflowState.setupTaskDependencies();

      // Store the workflow state in registry
      this.workflowStateRegistry.register(this.taskRunId, this.workflowState);

      // Register event handlers
      this.cleanupFn = this.registerEventHandlers();

      try {
        // Start executing tasks that are ready to run
        this.executeInitialTasks();

        // Wait for all tasks to complete
        const outputs = await this.waitForWorkflowCompletion();

        this.logger.info("Workflow execution completed successfully");

        // Call the completion callback if provided
        if (this.onWorkflowCompleted) {
          this.onWorkflowCompleted(outputs);
        }

        // Return the outputs
        return outputs;
      } finally {
        // Clean up event handlers
        if (this.cleanupFn) {
          this.cleanupFn();
        }
      }
    } catch (error) {
      // Clean up workflow state in case of error
      this.workflowStateRegistry.remove(this.taskRunId);

      this.logger.error({ err: error }, "Workflow execution failed");

      // Call the failure callback if provided
      if (this.onWorkflowFailed) {
        this.onWorkflowFailed(
          error instanceof Error ? error : new Error(String(error))
        );
      }

      throw error;
    }
  }

  /**
   * Register all event handlers for this workflow execution
   * Returns a cleanup function to remove the handlers
   */
  private registerEventHandlers(): () => void {
    const boundTaskCompleted = this.onTaskCompleted.bind(this);
    const boundTaskFailed = this.onTaskFailed.bind(this);
    const boundWorkflowDeadlocked = this.onWorkflowDeadlocked.bind(this);

    // Register event listeners
    this.eventBus.on(EventType.TASK_COMPLETED, boundTaskCompleted);
    this.eventBus.on(EventType.TASK_FAILED, boundTaskFailed);
    this.eventBus.on(EventType.TASK_DEADLOCKED, boundWorkflowDeadlocked);

    // Return cleanup function to remove listeners
    return () => {
      this.eventBus.off(EventType.TASK_COMPLETED, boundTaskCompleted);
      this.eventBus.off(EventType.TASK_FAILED, boundTaskFailed);
      this.eventBus.off(EventType.TASK_DEADLOCKED, boundWorkflowDeadlocked);
    };
  }

  /**
   * Execute tasks that are ready to run initially
   */
  private executeInitialTasks(): void {
    if (!this.workflowState) {
      throw new Error("Workflow state not initialized");
    }

    const readyTasks = this.workflowState.findReadyTasks();

    if (readyTasks.length === 0) {
      throw new Error(`No ready tasks found for workflow`);
    }

    for (const task of readyTasks) {
      const params = {
        taskId: task.id,
        taskRunId: task.context.taskRunId,
        rootTaskRunId: this.rootTaskRunId,
        taskType: task.getTaskType(),
        parentTaskRunId: task.context.parentTaskRunId,
      };

      // Emit task ready event without awaiting to allow parallel execution
      this.eventBus
        .emit(EventFactory.createTaskReadyEvent(params))
        .catch((error) => {
          this.logger.error(
            { err: error, taskId: task.id },
            "Error emitting ready event for task"
          );
        });
    }
  }

  /**
   * Wait for all workflow tasks to complete
   */
  private waitForWorkflowCompletion(): Promise<any> {
    if (!this.workflowState) {
      throw new Error("Workflow state not initialized");
    }

    // If we have no child tasks, resolve immediately
    if (this.workflowState.getTasks().length === 0) {
      this.logger.debug("No child tasks found, resolving immediately");
      return Promise.resolve(this.workflowState.getOutputs());
    }

    return new Promise<any>((resolve, reject) => {
      this.resolveFn = resolve;
      this.rejectFn = reject;
    });
  }

  /**
   * Handle task completed events
   */
  private async onTaskCompleted(event: TaskCompletedEvent): Promise<void> {
    // Check if this is a child task of our workflow
    if (event.parentTaskRunId === this.taskRunId) {
      this.logger.debug({ taskRunId: event.taskRunId }, "Child task completed");

      const workflowState = this.workflowStateRegistry.get(this.taskRunId);
      if (!workflowState) {
        this.logger.error(
          { taskRunId: event.taskRunId },
          "Workflow state not found for task"
        );
        return;
      }

      // Check if workflow is complete
      if (workflowState.isComplete() && this.resolveFn) {
        const outputs = workflowState.getOutputs();
        this.resolveFn(outputs);
      }
    }
  }

  /**
   * Handle task failed events
   */
  private async onTaskFailed(event: TaskFailedEvent): Promise<void> {
    // Check if this is a child task of our workflow
    if (event.parentTaskRunId === this.taskRunId && this.rejectFn) {
      this.logger.warn(
        { taskRunId: event.taskRunId, error: event.error },
        "Child task failed"
      );

      // If any child task fails, reject the promise
      this.rejectFn(new Error(`Child task failed: ${event.error}`));
    }
  }

  /**
   * Handle workflow deadlocked events
   */
  private async onWorkflowDeadlocked(
    event: TaskDeadlockedEvent
  ): Promise<void> {
    if (event.taskRunId === this.taskRunId && this.rejectFn) {
      const workflowState = this.workflowStateRegistry.get(this.taskRunId);

      this.logger.warn({ taskRunId: event.taskRunId }, "Workflow deadlocked");

      // Check if we have pending tasks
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

  /**
   * Clean up resources
   */
  cleanup(): void {
    if (this.cleanupFn) {
      this.cleanupFn();
    }
    this.workflowStateRegistry.remove(this.taskRunId);
  }
}
