import {
  Task,
  InputParameterMapping,
  OutputParameterMapping,
  TaskContext,
} from "../task";
import { WorkflowTaskInput, WorkflowTaskOutput } from "./workflow_schemas";
import { TaskType, Value, TaskStatus } from "../../../../shared/types";
import * as crypto from "crypto";
import { db } from "../../db/database";
import {
  EventBus,
  EventType,
  TaskCompletedEvent,
  TaskFailedEvent,
  EventFactory,
} from "../../events";
import { ExecutionService } from "../../services/execution_service";
import { WorkflowState } from "../../workflows/workflow_state";
import { WorkflowValidator } from "../../workflows/validation/workflow_validator";
import { TaskConfig } from "../../../../shared/types";

// Type for the task factory to avoid circular dependency
type TaskFactoryLike = {
  createTask(config: TaskConfig, context: TaskContext): Task<any, any>;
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
    inputParameterMappings: InputParameterMapping[],
    outputParameterMappings: OutputParameterMapping[],
    private readonly eventBus: EventBus,
    private readonly taskFactory: TaskFactoryLike,
    context: TaskContext,
    private readonly workflowValidator: WorkflowValidator = new WorkflowValidator()
  ) {
    super(id, inputParameterMappings, outputParameterMappings, context);
  }

  protected getTaskType(): TaskType {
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
      if (!inputs.workflowConfig || !inputs.workflowConfig.value) {
        throw new Error("Missing required workflow configuration");
      }
      const workflowConfig = inputs.workflowConfig.value;

      // Get the inputs for the workflow
      if (!inputs.inputs || !inputs.inputs.value) {
        throw new Error("Missing required workflow inputs");
      }

      // Convert inputs to the format expected by the workflow
      const workflowInputs = (inputs.inputs.value || []).map((input) => ({
        metadata: {
          id: input.valueId,
          description: input.description,
        },
        value: input.value,
      }));

      console.log(
        `[WorkflowTask ${this.id}] Executing workflow with ${workflowInputs.length} inputs`
      );

      this.workflowValidator.validateWorkflow(workflowConfig);
      this.workflowValidator.validateWorkflowInputs(
        workflowInputs,
        workflowConfig.inputs,
        workflowConfig.tasks
      );

      // Create tasks from config using the helper function, passing the appropriate context
      const tasks = createTasksFromConfig(
        this.taskFactory,
        workflowConfig.tasks,
        this.context.taskRunId, // set the parent task run id to the current task run id
        this.context.rootTaskRunId
      );

      // Create and initialize workflow state
      const workflowState = new WorkflowState(workflowConfig, tasks, this.id);

      // Set inputs and setup task dependencies
      workflowState.setInputs(workflowInputs);
      workflowState.setupTaskDependencies();

      // Store the workflow state in active workflows
      WorkflowTask.activeWorkflows.set(this.context.taskRunId, workflowState);

      // Find initially ready tasks and emit events for them
      const readyTasks = workflowState.findReadyTasks();

      if (readyTasks.length === 0) {
        throw new Error(
          `[WorkflowTask ${this.id}] No ready tasks found for workflow`
        );
      }

      for (const task of readyTasks) {
        const taskDef = workflowState.getTaskDefinition(task.id);
        const params = {
          taskId: task.id,
          taskRunId: task.context.taskRunId,
          rootTaskRunId: this.context.rootTaskRunId,
          taskType: taskDef?.type || "unknown",
          parentTaskRunId: this.context.taskRunId,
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

      console.log(
        `[WorkflowTask ${this.id}] Waiting for child tasks to complete`
      );

      // Wait for all child tasks to complete or fail
      const childTaskIds = tasks.map((task) => task.id);
      const completedTaskIds = new Set<string>();
      const failedTaskIds = new Set<string>();

      await new Promise<void>((resolve, reject) => {
        const onTaskCompleted = async (
          event: TaskCompletedEvent
        ): Promise<void> => {
          // Check if this is a child task of our workflow
          // Make sure to only process events for this specific workflow
          if (
            event.parentTaskRunId === this.id &&
            childTaskIds.includes(event.taskRunId)
          ) {
            console.log(
              `[WorkflowTask ${this.id}] Child task ${event.taskRunId} completed`
            );
            completedTaskIds.add(event.taskRunId);

            // Check if all tasks are complete (either completed or failed)
            if (
              completedTaskIds.size + failedTaskIds.size ===
              childTaskIds.length
            ) {
              if (failedTaskIds.size > 0) {
                reject(
                  new Error(
                    `Child task(s) failed: ${Array.from(failedTaskIds).join(", ")}`
                  )
                );
              } else {
                resolve();
              }
            }
          }
        };

        const onTaskFailed = async (event: TaskFailedEvent): Promise<void> => {
          // Check if this is a child task of our workflow
          // Make sure to only process events for this specific workflow
          if (
            event.parentTaskRunId === this.id &&
            childTaskIds.includes(event.taskRunId)
          ) {
            console.log(
              `[WorkflowTask ${this.id}] Child task ${event.taskRunId} failed: ${event.error}`
            );
            failedTaskIds.add(event.taskRunId);

            // Check if all tasks are complete (either completed or failed)
            if (
              completedTaskIds.size + failedTaskIds.size ===
              childTaskIds.length
            ) {
              reject(
                new Error(
                  `Child task(s) failed: ${Array.from(failedTaskIds).join(", ")}`
                )
              );
            }
          }
        };

        // Register event listeners
        this.eventBus.on(EventType.TASK_COMPLETED, onTaskCompleted);
        this.eventBus.on(EventType.TASK_FAILED, onTaskFailed);

        // Clean up function to remove listeners
        const cleanup = () => {
          this.eventBus.off(EventType.TASK_COMPLETED, onTaskCompleted);
          this.eventBus.off(EventType.TASK_FAILED, onTaskFailed);
        };

        // Check if any child tasks are already complete (in case events were processed before listeners were registered)
        console.log(
          `[WorkflowTask ${this.id}] Checking if any child tasks are already complete`
        );

        // Use then() instead of await since we're inside a Promise constructor
        db.listTaskRuns(this.id)
          .then((completedChildTasks) => {
            for (const task of completedChildTasks) {
              if (childTaskIds.includes(task.taskId)) {
                if (task.status === TaskStatus.COMPLETED) {
                  console.log(
                    `[WorkflowTask ${this.id}] Found already completed child task: ${task.taskId}`
                  );
                  completedTaskIds.add(task.taskId);
                } else if (task.status === TaskStatus.FAILED) {
                  console.log(
                    `[WorkflowTask ${this.id}] Found already failed child task: ${task.taskId}`
                  );
                  failedTaskIds.add(task.taskId);
                }
              }
            }

            // Immediately check if all tasks are already complete
            if (
              completedTaskIds.size + failedTaskIds.size ===
              childTaskIds.length
            ) {
              if (failedTaskIds.size > 0) {
                cleanup();
                reject(
                  new Error(
                    `Child task(s) failed: ${Array.from(failedTaskIds).join(", ")}`
                  )
                );
              } else {
                cleanup();
                resolve();
              }
            }
          })
          .catch((error) => {
            console.error(
              `[WorkflowTask ${this.id}] Error checking task status: ${error}`
            );
          });

        // If we have no child tasks, resolve immediately
        if (childTaskIds.length === 0) {
          cleanup();
          resolve();
        }
      });

      // Clean up the workflow state
      WorkflowTask.activeWorkflows.delete(this.id);

      // Get the outputs from the workflow state
      const outputs = workflowState.getOutputs();

      console.log(
        `[WorkflowTask ${this.id}] Workflow execution completed successfully with ${outputs.length} outputs`
      );

      // Ensure outputs are properly formatted with metadata
      const formattedOutputs = outputs.map((output) => {
        // If output doesn't have metadata, ensure it's added
        if (!output.metadata || !output.metadata.id) {
          return {
            metadata: {
              id: output.metadata?.id || "output", // Provide a default ID if missing
              description: output.metadata?.description || "Workflow output",
            },
            value: output.value,
          };
        }
        return output;
      });

      // Return the workflow outputs
      return {
        outputs: formattedOutputs,
      };
    } catch (error) {
      // Clean up workflow state in case of error
      WorkflowTask.activeWorkflows.delete(this.id);

      console.error(
        `[WorkflowTask ${this.id}] Workflow execution failed:`,
        error
      );
      throw new Error(
        `Workflow execution failed: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }
}
