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
import logger from "../../lib/logger";
import { WorkflowStateRegistry } from "../../workflows/workflow_state_registry";
import {
  WorkflowExecutor,
  TaskFactoryLike,
} from "../../workflows/workflow_executor";

// Re-export the createTasksFromConfig function for backward compatibility
export { createTasksFromConfig } from "../../workflows/workflow_executor";

/**
 * WorkflowTask executes a workflow. This allows for composition of
 * workflows and enables complex workflow patterns.
 */
export class WorkflowTask extends Task<WorkflowTaskInput, WorkflowTaskOutput> {
  private logger = logger.child({ component: "WorkflowTask", taskId: this.id });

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
    this.logger = logger.child({ component: "WorkflowTask", taskId: this.id });
  }

  getTaskType(): TaskType {
    return TaskType.WORKFLOW;
  }

  /**
   * Execute the workflow with the provided inputs
   */
  async run(inputs: WorkflowTaskInput): Promise<WorkflowTaskOutput> {
    this.logger.info("Starting execution of workflow");

    try {
      // Get the workflow configuration from inputs
      if (!inputs.workflowConfig) {
        throw new Error("Missing required workflow configuration");
      }

      // Get the workflow inputs
      const workflowArgs = inputs.inputs || {};

      // Create workflow executor to handle the workflow execution
      const executor = new WorkflowExecutor(
        this.context.taskRunId,
        this.context.rootTaskRunId,
        this.context.parentTaskRunId || this.context.taskRunId,
        inputs.workflowConfig,
        workflowArgs,
        this.eventBus,
        this.taskFactory,
        this.workflowValidator,
        this.workflowStateRegistry,
        // Callback for when the workflow completes successfully
        async (outputs) => {
          await this.eventBus.emit(
            EventFactory.createTaskCompletedEvent({
              taskRunId: this.context.taskRunId,
              parentTaskRunId:
                this.context.parentTaskRunId || this.context.taskRunId,
              taskType: this.getTaskType(),
              outputs: [outputs], // Wrap the outputs in an array as expected by the event
            })
          );
        },
        // Callback for when the workflow fails
        async (error) => {
          await this.eventBus.emit(
            EventFactory.createTaskFailedEvent({
              taskRunId: this.context.taskRunId,
              parentTaskRunId:
                this.context.parentTaskRunId || this.context.taskRunId,
              taskType: this.getTaskType(),
              error: error.message,
            })
          );
        }
      );

      // Execute the workflow and get the outputs
      const outputs = await executor.execute();

      this.logger.info(
        "Workflow execution completed successfully with outputs"
      );

      // Return the workflow outputs directly as an object
      return outputs;
    } catch (error) {
      this.logger.error({ err: error }, "Workflow execution failed");

      throw new Error(
        `Workflow execution failed: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }
}
