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
import {
  WorkflowExecutor,
  TaskFactoryLike,
} from "../../workflows/workflow_executor";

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
  // Track item processing results
  private results: any[] = [];
  private successCount: number = 0;
  private errorCount: number = 0;
  private itemCount: number = 0;
  private completedCount: number = 0;

  private logger = logger.child({ component: "ForEachTask", taskId: this.id });
  private executors: WorkflowExecutor[] = [];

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

      // Pre-allocate the results array
      this.results = new Array(this.itemCount);
      const additionalInputs = inputs.inputs || {};

      // Create a promise for each item
      const executionPromises = inputs.items.map((item, index) =>
        this.processItem(inputs.workflowConfig, item, index, additionalInputs)
      );

      // Wait for all items to be processed
      await Promise.all(executionPromises);

      // Create the result object
      const result = {
        results: this.results,
        metadata: {
          itemCount: this.itemCount,
          successCount: this.successCount,
          errorCount: this.errorCount,
        },
      };

      // Emit task completed event
      await this.eventBus.emit(
        EventFactory.createTaskCompletedEvent({
          taskRunId: this.context.taskRunId,
          parentTaskRunId:
            this.context.parentTaskRunId || this.context.taskRunId,
          taskType: this.getTaskType(),
          outputs: [result], // Wrap the outputs in an array as expected by the event
        })
      );

      // Return results and metadata
      return result;
    } catch (error) {
      this.logger.error({ err: error }, "Task execution failed");

      // Emit task failed event
      await this.eventBus.emit(
        EventFactory.createTaskFailedEvent({
          taskRunId: this.context.taskRunId,
          parentTaskRunId:
            this.context.parentTaskRunId || this.context.taskRunId,
          taskType: this.getTaskType(),
          error: error instanceof Error ? error.message : String(error),
        })
      );

      throw new Error(
        `FOR_EACH task execution failed: ${error instanceof Error ? error.message : String(error)}`
      );
    } finally {
      // Clean up all executors
      this.executors.forEach((executor) => executor.cleanup());
      this.executors = [];
    }
  }

  /**
   * Process a single item from the array
   */
  private async processItem(
    workflowConfig: WorkflowConfig,
    item: any,
    index: number,
    additionalInputs: Record<string, any>
  ): Promise<void> {
    try {
      // Create a task run ID for this item's workflow
      const itemTaskRunId = `${this.context.taskRunId}_item_${index}_${crypto.randomUUID()}`;

      // Resolve inputs with $item and $index references
      const resolvedInputs = this.resolveItemInputs(
        additionalInputs,
        item,
        index
      );

      // Create the workflow executor for this item
      const executor = new WorkflowExecutor(
        itemTaskRunId,
        this.context.rootTaskRunId,
        this.context.taskRunId,
        workflowConfig,
        resolvedInputs,
        this.eventBus,
        this.taskFactory,
        this.workflowValidator,
        this.workflowStateRegistry,
        // On workflow completed
        (outputs) => {
          this.results[index] = outputs;
          this.successCount++;
          this.completedCount++;
        },
        // On workflow failed
        (error) => {
          this.results[index] = {
            error: error.message,
            index,
            item,
          };
          this.errorCount++;
          this.completedCount++;
        }
      );

      // Track the executor for cleanup
      this.executors.push(executor);

      // Execute the workflow
      await executor.execute();
    } catch (error) {
      this.logger.error(
        { err: error, itemIndex: index },
        "Error executing workflow for item"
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
}
