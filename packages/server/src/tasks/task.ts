import { Value, ParameterMapping, TaskType } from "../../../shared/types";
import { TaskInput, TaskOutput } from "../workflows/validation/task_schemas";
import { TaskValidator } from "../workflows/validation/task_validator";
import { EventEmitter, EventFactory } from "../events";
import { eventBus } from "../events";

export { Value, ParameterMapping, TaskConfig } from "../../../shared/types";

export type InputParameterMapping = ParameterMapping;
export type OutputParameterMapping = ParameterMapping;

export abstract class Task<
  TInputs extends TaskInput = TaskInput,
  TOutputs extends TaskOutput = TaskOutput,
> {
  private validator: TaskValidator;
  private eventEmitter: EventEmitter;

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

  async execute(availableValues: Map<string, Value>): Promise<Value[]> {
    // Extract the workflow run ID from the available values if present
    const workflowRunId =
      (availableValues.get("__workflowRunId__")?.value as string) || "unknown";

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
