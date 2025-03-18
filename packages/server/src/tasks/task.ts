import { Value, ParameterMapping, TaskType } from "../../../shared/types";
import { TaskInput, TaskOutput } from "../workflows/validation/task_schemas";
import { TaskValidator } from "../workflows/validation/task_validator";
import { EventEmitter, EventFactory } from "../events";
import { eventBus } from "../events";

export { Value, ParameterMapping, TaskConfig } from "../../../shared/types";

export type InputParameterMapping = ParameterMapping;
export type OutputParameterMapping = ParameterMapping;

/**
 * Context information for task execution
 */
export interface TaskContext {
  /** The workflow run ID this task is executing within */
  workflowRunId: string;
  /** Optional parent task run ID for nested tasks */
  parentTaskRunId?: string;
}

export abstract class Task<
  TInputs extends TaskInput = TaskInput,
  TOutputs extends TaskOutput = TaskOutput,
> {
  private validator: TaskValidator;
  private eventEmitter: EventEmitter;
  private context?: TaskContext;

  constructor(
    readonly id: string,
    readonly inputParameterMappings: InputParameterMapping[],
    readonly outputParameterMappings: OutputParameterMapping[],
    eventEmitter?: EventEmitter
  ) {
    this.validator = new TaskValidator(this.getTaskType(), this.id);
    this.eventEmitter = eventEmitter || eventBus;
  }

  protected abstract getTaskType(): TaskType;

  abstract run(inputs: TInputs): Promise<TOutputs>;

  /**
   * Set execution context for the task
   */
  setContext(context: TaskContext): void {
    this.context = context;
  }

  /**
   * Get the current workflow run ID, or "unknown" if not set
   */
  getWorkflowRunId(): string {
    return this.context?.workflowRunId || "unknown";
  }

  /**
   * Get the parent task run ID if available
   */
  getParentTaskRunId(): string | undefined {
    return this.context?.parentTaskRunId;
  }

  async execute(availableValues: Map<string, Value>): Promise<Value[]> {
    // Use the context's workflow run ID if available
    const workflowRunId = this.getWorkflowRunId();

    // Emit task started event
    await this.eventEmitter.emit(
      EventFactory.createTaskStartedEvent({
        taskId: this.id,
        workflowRunId,
        taskType: String(this.getTaskType()),
        taskConfig: {
          inputs: this.inputParameterMappings,
          outputs: this.outputParameterMappings,
        },
        parentTaskRunId: this.getParentTaskRunId(),
      })
    );

    // Build input object based on parameter mappings
    const taskInputs = {} as Record<string, Value>;

    // Populate and validate only dynamic inputs
    for (const mapping of this.inputParameterMappings) {
      if ("value" in mapping && mapping.value !== undefined) {
        // Static value was already validated at creation time
        taskInputs[mapping.parameterName] = {
          metadata: {
            id: mapping.valueId,
            description: mapping.description,
          },
          value: mapping.value,
        };
      } else {
        // Dynamic value needs runtime validation
        const value = availableValues.get(mapping.valueId);
        if (!value) {
          const error = new Error(
            `Required value "${mapping.valueId}" not available for task ${this.id}`
          );

          // Emit task failed event
          await this.eventEmitter.emit(
            EventFactory.createTaskFailedEvent({
              taskId: this.id,
              workflowRunId,
              error: error.message,
            })
          );

          throw error;
        }
        this.validator.validateSingleInput(mapping.parameterName, value);
        taskInputs[mapping.parameterName] = value;
      }
    }

    // Execute task and validate outputs
    let result;
    try {
      result = await this.run(taskInputs as TInputs);
      this.validator.validateOutput(result);

      // Emit task completed event
      await this.eventEmitter.emit(
        EventFactory.createTaskCompletedEvent({
          taskId: this.id,
          workflowRunId,
          output: result,
        })
      );
    } catch (error) {
      // Emit task failed event
      await this.eventEmitter.emit(
        EventFactory.createTaskFailedEvent({
          taskId: this.id,
          workflowRunId,
          error: error instanceof Error ? error.message : String(error),
        })
      );

      throw new Error(
        `Task execution failed for ${String(this.getTaskType())} task ${this.id}: ${error instanceof Error ? error.message : String(error)}`
      );
    }

    return Object.values(result);
  }

  /**
   * Validates static input values that are defined in the task configuration
   */
  validateStaticInputs(): void {
    this.validator.validateStaticInputs(this.inputParameterMappings);
  }
}
