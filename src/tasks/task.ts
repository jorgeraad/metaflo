export interface ValueMetadata {
  id: string;  // Globally unique ID that represents this value throughout the workflow
  description: string;
}

export interface Value<T = any> {
  metadata: ValueMetadata;
  value: T;
}

export interface TaskInputs {
  [parameterName: string]: Value;  // Map of parameter name to value
}

export interface TaskOutputs {
  [parameterName: string]: Value;  // Map of parameter name to value
}

// Maps global value IDs to task-specific parameter names, including metadata
export interface ParameterMapping {
  parameterName: string;   // Name of the parameter in the task's input/output type
  valueId: string;        // Global ID of the value to use
  description: string;    // Description of what this parameter represents
  value?: any;           // Optional static value that can be provided directly in the workflow definition
}

export type InputParameterMapping = ParameterMapping;
export type OutputParameterMapping = ParameterMapping;

export enum TaskType {
  LLM,
  SEARCH,
}

export abstract class Task<TInputs extends TaskInputs = TaskInputs, TOutputs extends TaskOutputs = TaskOutputs> {
  constructor(
    readonly id: string,
    readonly dependsOn: Task<any, any>[] = [],
    readonly inputParameterMappings: InputParameterMapping[],
    readonly outputParameterMappings: OutputParameterMapping[]
  ) {
    this.dependsOn = dependsOn;
    this.validateMappings();
    this.validateDependencies();
  }

  protected abstract getRequiredInputParameters(): string[];
  protected abstract getRequiredOutputParameters(): string[];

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

  private validateDependencies() {
    // Check that dependencies are actually needed
    for (const dependency of this.dependsOn) {
      const usesAnyDependencyOutputs = this.inputParameterMappings.some(input => {
        // If input has static value, it doesn't need a dependency
        if ('value' in input && input.value !== undefined) {
          return false;
        }

        // Check if this input comes from the dependency
        return dependency.outputParameterMappings.some(
          output => output.valueId === input.valueId
        );
      });

      if (!usesAnyDependencyOutputs) {
        throw new Error(
          `Task "${this.id}" declares dependency on task "${dependency.id}" but doesn't use any of its outputs or only uses statically defined values`
        );
      }
    }
  }

  abstract run(inputs: TInputs): Promise<TOutputs>;

  async execute(availableValues: Map<string, Value>): Promise<Value[]> {
    // Execute dependencies
    await Promise.all(
      this.dependsOn.map(async (task) => {
        const result = await task.execute(availableValues);
        result.forEach(value => {
          availableValues.set(value.metadata.id, value);
        });
      })
    );

    // Map inputs using parameter mappings
    const inputs = this.inputParameterMappings.reduce((acc, mapping) => {
      const value = availableValues.get(mapping.valueId);
      if (!value) {
        throw new Error(`No value found for required input ${mapping.valueId} in task ${this.id}`);
      }
      acc[mapping.parameterName] = value;
      return acc;
    }, {} as TaskInputs);

    // Run the task
    const outputs = await this.run(inputs as TInputs);

    // Convert outputs back to array form using the output mappings
    return this.outputParameterMappings.map(mapping => ({
      metadata: {
        id: mapping.valueId,
        description: mapping.description
      },
      value: outputs[mapping.parameterName].value
    }));
  }
}
