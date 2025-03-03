import { Value, ParameterMapping, TaskConfig } from "../../../shared/types";
import {
  TaskInput,
  TaskOutput,
  taskSchemaMap,
} from "../validation/task_schemas";
import { z } from "zod";
import { TaskValidator } from "../validation/task_validator";

export { Value, ParameterMapping, TaskConfig } from "../../../shared/types";

export type InputParameterMapping = ParameterMapping;
export type OutputParameterMapping = ParameterMapping;

export abstract class Task<
  TInputs extends TaskInput = TaskInput,
  TOutputs extends TaskOutput = TaskOutput
> {
  private validator: TaskValidator;

  constructor(
    readonly id: string,
    readonly inputParameterMappings: InputParameterMapping[],
    readonly outputParameterMappings: OutputParameterMapping[]
  ) {
    this.validator = new TaskValidator(this.getTaskType(), this.id);
  }

  protected abstract getTaskType(): keyof typeof taskSchemaMap;

  abstract run(inputs: TInputs): Promise<TOutputs>;

  async execute(availableValues: Map<string, Value>): Promise<Value[]> {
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
          throw new Error(
            `Required value "${mapping.valueId}" not available for task ${this.id}`
          );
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
    } catch (error) {
      throw new Error(
        `Task execution failed for ${this.getTaskType()} task ${this.id}: ${error instanceof Error ? error.message : String(error)
        }`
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
