import { Value, ParameterMapping, TaskConfig } from "../../../shared/types";
import {
  TaskInput,
  TaskOutput,
  taskSchemaMap,
} from "../validation/task_schemas";
import { z } from "zod";

export { Value, ParameterMapping, TaskConfig } from "../../../shared/types";

export type InputParameterMapping = ParameterMapping;
export type OutputParameterMapping = ParameterMapping;

export abstract class Task<
  TInputs extends TaskInput = TaskInput,
  TOutputs extends TaskOutput = TaskOutput
> {
  constructor(
    readonly id: string,
    readonly inputParameterMappings: InputParameterMapping[],
    readonly outputParameterMappings: OutputParameterMapping[]
  ) {
    this.validateMappings();
  }

  protected abstract getTaskType(): keyof typeof taskSchemaMap;

  private validateMappings() {
    // This entire method can be removed since Zod schemas now handle:
    // - Unique value IDs
    // - Required parameter validation
    // - Unknown parameter validation
  }

  private getTaskSchemas(): {
    inputSchema: z.ZodSchema;
    outputSchema: z.ZodSchema;
  } {
    const taskType = this.getTaskType();
    const schemas = taskSchemaMap[taskType];
    if (!schemas) {
      throw new Error(`No schemas found for task type: ${taskType}`);
    }
    return schemas;
  }

  abstract run(inputs: TInputs): Promise<TOutputs>;

  async execute(availableValues: Map<string, Value>): Promise<Value[]> {
    // Build input object based on parameter mappings
    const taskInputs = {} as Record<string, Value>;

    // Populate inputs with values from mappings
    for (const mapping of this.inputParameterMappings) {
      const value = availableValues.get(mapping.valueId);
      if (!value && (!("value" in mapping) || mapping.value === undefined)) {
        throw new Error(
          `Required value "${mapping.valueId}" not available for task ${this.id}`
        );
      }
      // Use static value if provided, otherwise use value from store
      taskInputs[mapping.parameterName] =
        "value" in mapping && mapping.value !== undefined
          ? {
              metadata: {
                id: mapping.valueId,
                description: mapping.description,
              },
              value: mapping.value,
            }
          : value!;
    }

    // Get task-specific schemas
    const { inputSchema, outputSchema } = this.getTaskSchemas();

    // Validate inputs using task-specific schema
    try {
      inputSchema.parse(taskInputs);
    } catch (error) {
      throw new Error(
        `Input validation failed for ${this.getTaskType()} task ${this.id}: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }

    // Execute task and validate outputs using task-specific schema
    const result = await this.run(taskInputs as TInputs);
    try {
      outputSchema.parse(result);
    } catch (error) {
      throw new Error(
        `Output validation failed for ${this.getTaskType()} task ${this.id}: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }

    return Object.values(result);
  }
}
