import { Task, TaskContext } from "../task";
import { TaskType, TaskInputs, WorkflowConfig } from "../../../../shared/types";
import { ForEachTaskInput, ForEachTaskOutput } from "./for_each_schemas";
import {
  EventBus,
  EventType,
  EventFactory,
  TaskCompletedEvent,
  TaskFailedEvent,
} from "../../events";
import * as crypto from "crypto";
import { WorkflowValidator } from "../../workflows/validation/workflow_validator";
import { WorkflowState } from "../../workflows/workflow_state";
import {
  ExecutionContext,
  resolveInput,
  resolveInputs,
} from "../../utils/reference_resolver";
import logger from "../../lib/logger";
import { WorkflowStateRegistry } from "../../workflows/workflow_state_registry";
import { createTasksFromConfig } from "../workflow/workflow_task";

// Type for the task factory to avoid circular dependency
type TaskFactoryLike = {
  createTask(config: any, context: TaskContext): Task<any, any>;
  createTasks?(config: WorkflowConfig, context: TaskContext): Task<any, any>[];
};

/**
 * Custom execution context specifically for FOR_EACH task
 * to resolve $item and $index references.
 */
interface ForEachExecutionContext extends ExecutionContext {
  item: any;
  index: number;
}

/**
 * ForEachTask executes a workflow for each item in a list.
 * This enables parallel processing of multiple items using the same workflow.
 */
export class ForEachTask extends Task<ForEachTaskInput, ForEachTaskOutput> {
  // Store active child workflow states
  private workflowStates: Map<string, WorkflowState> = new Map();
  private logger = logger.child({ component: "ForEachTask", taskId: this.id });

  // Store promise resolution functions to be called by event handlers
  private resolveFn: (() => void) | null = null;
  private rejectFn: ((error: Error) => void) | null = null;

  // Track item processing results
  private results: any[] = [];
  private successCount: number = 0;
  private errorCount: number = 0;
  private itemCount: number = 0;
  private completedCount: number = 0;

  private itemTaskRunIds: string[] = [];

  constructor(
    id: string,
    inputs: TaskInputs,
    context: TaskContext,
    private readonly eventBus: EventBus,
    private readonly taskFactory: TaskFactoryLike,
    private readonly workflowValidator: WorkflowValidator = new WorkflowValidator(),
    private readonly workflowStateRegistry: WorkflowStateRegistry
  ) {
    super(id, inputs, context);
    this.logger = logger.child({ component: "ForEachTask", taskId: this.id });
  }

  getTaskType(): TaskType {
    return TaskType.FOR_EACH;
  }

  /**
   * Execute the FOR_EACH task with the provided inputs
   */
  async run(inputs: ForEachTaskInput): Promise<ForEachTaskOutput> {
    this.logger.info("Starting execution of FOR_EACH task");

    try {
      // Validate inputs
      if (!inputs.workflowConfig) {
        throw new Error("Missing required workflow configuration");
      }

      if (!inputs.items || !Array.isArray(inputs.items)) {
        throw new Error(
          "Missing required items array or items is not an array"
        );
      }

      // Store item count for reporting
      this.itemCount = inputs.items.length;

      if (this.itemCount === 0) {
        // No items to process, return empty results
        return {
          results: [],
          metadata: {
            itemCount: 0,
            successCount: 0,
            errorCount: 0,
          },
        };
      }

      // Validate the workflow configuration
      this.workflowValidator.validateWorkflow(inputs.workflowConfig);

      // Register event handlers
      const cleanup = this.registerEventHandlers();

      try {
        // Process each item
        await this.processItems(
          inputs.workflowConfig,
          inputs.items,
          inputs.inputs || {}
        );

        // Wait for all workflows to complete
        await this.waitForCompletion();

        // Return results and metadata
        return {
          results: this.results,
          metadata: {
            itemCount: this.itemCount,
            successCount: this.successCount,
            errorCount: this.errorCount,
          },
        };
      } finally {
        // Always clean up event handlers
        cleanup();

        // Clean up any workflow states
        this.workflowStates.clear();

        // Remove registered workflow states
        for (const itemTaskRunId of this.itemTaskRunIds) {
          this.workflowStateRegistry.remove(itemTaskRunId);
        }
      }
    } catch (error) {
      this.logger.error({ err: error }, "Task execution failed");
      throw new Error(
        `FOR_EACH task execution failed: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  /**
   * Resolves a single reference with support for $item and $index
   * @param value Value that might contain references
   * @param context Custom execution context for the current item
   */
  private resolveItemReference(
    paramName: string,
    value: any,
    context: ForEachExecutionContext
  ): any {
    // Special handling for $item and $index references
    if (typeof value === "string") {
      if (value === "$item") {
        return context.item;
      } else if (value === "$index") {
        return context.index;
      }
    }

    // Use the standard reference resolver for other references
    return resolveInput(paramName, value, context, this.id);
  }

  /**
   * Resolves all inputs with support for $item and $index
   * @param inputs Inputs map that might contain references
   * @param item Current item being processed
   * @param index Index of the current item
   * @returns Resolved inputs with all references replaced
   */
  private resolveItemInputs(
    inputs: Record<string, any>,
    item: any,
    index: number
  ): Record<string, any> {
    // Create custom execution context with item and index
    const context: ForEachExecutionContext = {
      args: {},
      taskOutputs: new Map(),
      item,
      index,
    };

    const resolvedInputs: Record<string, any> = {};

    // Resolve each input
    for (const [key, value] of Object.entries(inputs)) {
      resolvedInputs[key] = this.resolveItemReference(key, value, context);
    }

    return resolvedInputs;
  }

  /**
   * Register all event handlers for this task execution
   * Returns a cleanup function to remove the handlers
   */
  private registerEventHandlers(): () => void {
    // Register event listeners
    this.eventBus.on(EventType.TASK_COMPLETED, this.onTaskCompleted.bind(this));
    this.eventBus.on(EventType.TASK_FAILED, this.onTaskFailed.bind(this));

    // Return cleanup function to remove listeners
    return () => {
      this.eventBus.off(
        EventType.TASK_COMPLETED,
        this.onTaskCompleted.bind(this)
      );
      this.eventBus.off(EventType.TASK_FAILED, this.onTaskFailed.bind(this));
    };
  }

  /**
   * Handle task completed events
   */
  private async onTaskCompleted(event: TaskCompletedEvent): Promise<void> {
    // Only process events for tasks belonging to this FOR_EACH task
    if (
      event.parentTaskRunId &&
      event.parentTaskRunId.startsWith(this.context.taskRunId)
    ) {
      this.logger.debug({ taskRunId: event.taskRunId }, "Child task completed");

      // Store the result
      const itemIndex = this.getItemIndexFromTaskRunId(event.taskRunId);
      if (itemIndex !== -1) {
        // The task output should be an object, not an array
        this.results[itemIndex] =
          event.outputs && event.outputs.length > 0 ? event.outputs[0] : null;
        this.successCount++;
      }

      this.completedCount++;

      // Check if all items are processed
      if (this.completedCount === this.itemCount && this.resolveFn) {
        this.resolveFn();
      }
    }
  }

  /**
   * Handle task failed events
   */
  private async onTaskFailed(event: TaskFailedEvent): Promise<void> {
    // Only process events for tasks belonging to this FOR_EACH task
    if (
      event.parentTaskRunId &&
      event.parentTaskRunId.startsWith(this.context.taskRunId)
    ) {
      this.logger.warn(
        { taskRunId: event.taskRunId, error: event.error },
        "Child task failed"
      );

      // Store error result
      const itemIndex = this.getItemIndexFromTaskRunId(event.taskRunId);
      if (itemIndex !== -1) {
        this.results[itemIndex] = {
          error: event.error,
          index: itemIndex,
        };
        this.errorCount++;
      }

      this.completedCount++;

      // Check if all items are processed
      if (this.completedCount === this.itemCount && this.resolveFn) {
        this.resolveFn();
      }
    }
  }

  /**
   * Extract the item index from a task run ID
   */
  private getItemIndexFromTaskRunId(taskRunId: string): number {
    const match = taskRunId.match(/_item_(\d+)_/);
    if (match && match[1]) {
      return parseInt(match[1], 10);
    }
    return -1;
  }

  /**
   * Wait for all items to be processed
   */
  private waitForCompletion(): Promise<void> {
    // If all tasks are already complete, resolve immediately
    if (this.completedCount === this.itemCount) {
      return Promise.resolve();
    }

    // Otherwise wait for completion events
    return new Promise<void>((resolve, reject) => {
      this.resolveFn = resolve;
      this.rejectFn = reject;
    });
  }

  /**
   * Process all items in the array
   */
  private async processItems(
    workflowConfig: WorkflowConfig,
    items: any[],
    additionalInputs: Record<string, any>
  ): Promise<void> {
    // Pre-allocate the results array
    this.results = new Array(items.length);

    // Process each item
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const index = i;

      try {
        // Create a task run ID for this item's workflow
        const itemTaskRunId = `${this.context.taskRunId}_item_${index}_${crypto.randomUUID()}`;

        // Track the item task run ID
        this.itemTaskRunIds.push(itemTaskRunId);

        // Create a context for the workflow task
        const workflowContext: TaskContext = {
          taskRunId: itemTaskRunId,
          rootTaskRunId: this.context.rootTaskRunId,
          parentTaskRunId: this.context.taskRunId,
        };

        // Resolve inputs with $item and $index references
        const resolvedInputs = this.resolveItemInputs(
          additionalInputs,
          item,
          index
        );

        // Create the workflow task for this item
        const workflowTask = this.taskFactory.createTask(
          {
            id: `${this.id}_item_${index}`,
            type: TaskType.WORKFLOW,
            inputs: {
              workflowConfig: workflowConfig,
              inputs: resolvedInputs,
            },
          },
          workflowContext
        );

        // Create tasks for the child workflow
        const childTasks = createTasksFromConfig(
          this.taskFactory,
          workflowConfig.tasks,
          itemTaskRunId,
          this.context.rootTaskRunId
        );

        // Create and initialize workflow state for the child
        const itemWorkflowState = new WorkflowState(
          workflowConfig,
          childTasks,
          itemTaskRunId
        );

        // Set inputs and setup task dependencies
        itemWorkflowState.setInputs(resolvedInputs);
        itemWorkflowState.setupTaskDependencies();

        // Register the workflow state
        this.workflowStateRegistry.register(itemTaskRunId, itemWorkflowState);

        // Emit task ready event to start execution
        await this.eventBus.emit(
          EventFactory.createTaskReadyEvent({
            taskId: workflowTask.id,
            taskRunId: workflowTask.context.taskRunId,
            rootTaskRunId: this.context.rootTaskRunId,
            taskType: TaskType.WORKFLOW,
            parentTaskRunId: this.context.taskRunId,
          })
        );
      } catch (error) {
        this.logger.error(
          { err: error, itemIndex: index },
          "Error creating task for item"
        );

        // Store the error result
        this.results[index] = {
          error: error instanceof Error ? error.message : String(error),
          index,
          item,
        };

        // Update counters
        this.errorCount++;
        this.completedCount++;

        // If all items have failed immediately, resolve
        if (this.completedCount === this.itemCount && this.resolveFn) {
          this.resolveFn();
        }
      }
    }
  }
}
