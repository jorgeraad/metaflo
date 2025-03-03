import { Value, ParameterMapping, TaskConfig } from '../../../shared/types';
import { TaskInput, TaskOutput, taskSchemaMap } from '../validation/task_schemas';
import { z } from 'zod';

export { Value, ParameterMapping, TaskConfig } from '../../../shared/types';

export type InputParameterMapping = ParameterMapping;
export type OutputParameterMapping = ParameterMapping;

export abstract class Task<TInputs extends TaskInput = TaskInput, TOutputs extends TaskOutput = TaskOutput> {
  constructor(
    readonly id: string,
    readonly inputParameterMappings: InputParameterMapping[],
    readonly outputParameterMappings: OutputParameterMapping[]
  ) {
    this.validateMappings();
  }

  protected abstract getRequiredInputParameters(): string[];
  protected abstract getRequiredOutputParameters(): string[];
  protected abstract getTaskType(): keyof typeof taskSchemaMap;

  private validateMappings() {
    // Validate input mappings
    const uniqueInputValueIds = new Set(this.inputParameterMappings.map(m => m.valueId));
    if (uniqueInputValueIds.size !== this.inputParameterMappings.length) {
      throw new Error(`Duplicate value IDs in input parameter mappings for task ${this.id}`);
    }

    // Validate output mappings
    const uniqueOutputValueIds = new Set(this.outputParameterMappings.map(m => m.valueId));
    if (uniqueOutputValueIds.size !== this.outputParameterMappings.length) {
      throw new Error(`Duplicate value IDs in output parameter mappings for task ${this.id}`);
    }

    // Validate input parameters
    const requiredInputs = this.getRequiredInputParameters();
    const mappedInputs = new Set(this.inputParameterMappings.map(m => m.parameterName));
    for (const required of requiredInputs) {
      if (!mappedInputs.has(required)) {
        throw new Error(`Missing required input parameter mapping for "${required}" in task ${this.id}`);
      }
    }

    // Validate output parameters
    const requiredOutputs = this.getRequiredOutputParameters();
    const mappedOutputs = new Set(this.outputParameterMappings.map(m => m.parameterName));
    for (const required of requiredOutputs) {
      if (!mappedOutputs.has(required)) {
        throw new Error(`Missing required output parameter mapping for "${required}" in task ${this.id}`);
      }
    }

    // Check for unknown parameters
    for (const mapping of this.inputParameterMappings) {
      if (!requiredInputs.includes(mapping.parameterName)) {
        throw new Error(`Unknown input parameter "${mapping.parameterName}" mapped in task ${this.id}`);
      }
    }

    for (const mapping of this.outputParameterMappings) {
      if (!requiredOutputs.includes(mapping.parameterName)) {
        throw new Error(`Unknown output parameter "${mapping.parameterName}" mapped in task ${this.id}`);
      }
    }
  }

  private getTaskSchemas(): { inputSchema: z.ZodSchema, outputSchema: z.ZodSchema } {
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
      if (!value && (!('value' in mapping) || mapping.value === undefined)) {
        throw new Error(`Required value "${mapping.valueId}" not available for task ${this.id}`);
      }
      // Use static value if provided, otherwise use value from store
      taskInputs[mapping.parameterName] = ('value' in mapping && mapping.value !== undefined)
        ? { metadata: { id: mapping.valueId, description: mapping.description }, value: mapping.value }
        : value!;
    }

    // Get task-specific schemas
    const { inputSchema, outputSchema } = this.getTaskSchemas();

    // Validate inputs using task-specific schema
    try {
      inputSchema.parse(taskInputs);
    } catch (error) {
      throw new Error(`Input validation failed for ${this.getTaskType()} task ${this.id}: ${error instanceof Error ? error.message : String(error)}`);
    }

    // Execute task and validate outputs using task-specific schema
    const result = await this.run(taskInputs as TInputs);
    try {
      outputSchema.parse(result);
    } catch (error) {
      throw new Error(`Output validation failed for ${this.getTaskType()} task ${this.id}: ${error instanceof Error ? error.message : String(error)}`);
    }

    return Object.values(result);
  }
}
