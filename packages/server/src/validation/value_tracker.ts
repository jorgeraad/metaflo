import { WorkflowConfig, Value, ParameterMapping } from "../../../shared/types";
import { WorkflowValidationError } from "../../../shared/errors";

/**
 * Class responsible for tracking value production and consumption
 * throughout a workflow's lifecycle.
 */
export class ValueTracker {
  private availableValues: Map<string, Value>;
  private registeredMappings: Map<string, ParameterMapping>;

  constructor() {
    this.availableValues = new Map();
    this.registeredMappings = new Map();
  }

  /**
   * Register parameter mappings and validate their corresponding values
   */
  private registerAndValidateValues(
    values: Value[],
    mappings: ParameterMapping[]
  ): void {
    // First register all mappings
    for (const mapping of mappings) {
      if (this.registeredMappings.has(mapping.valueId)) {
        // Skip if this is a static value that's already registered
        if ("value" in mapping && mapping.value !== undefined) {
          continue;
        }
        throw new WorkflowValidationError(
          `Duplicate value ID found: ${mapping.valueId}`
        );
      }
      this.registeredMappings.set(mapping.valueId, mapping);
    }

    // Then validate and store values
    values.forEach((value) => {
      // Find corresponding mapping
      const mapping = mappings.find((m) => m.valueId === value.metadata.id);
      if (!mapping) {
        throw new WorkflowValidationError(
          `No mapping found for value ID ${value.metadata.id}`
        );
      }

      // Validate value matches mapping
      if (value.metadata.id !== mapping.valueId) {
        throw new WorkflowValidationError(
          `Value ID mismatch: expected ${mapping.valueId}, got ${value.metadata.id}`
        );
      }

      // Store the value
      this.availableValues.set(mapping.valueId, value);
    });
  }

  /**
   * Register workflow inputs - can be either static (from config) or dynamic (at runtime)
   */
  registerWorkflowInputs(values: Value[], mappings: ParameterMapping[]): void {
    this.registerAndValidateValues(values, mappings);
  }

  /**
   * Register static values from task configurations
   */
  registerStaticValues(mappings: ParameterMapping[]): void {
    const staticValues: Value[] = mappings
      .filter(
        (mapping): mapping is ParameterMapping & { value: any } =>
          "value" in mapping && mapping.value !== undefined
      )
      .map((mapping) => ({
        metadata: {
          id: mapping.valueId,
          description: mapping.description || "Static value",
        },
        value: mapping.value,
      }));

    this.registerAndValidateValues(staticValues, mappings);
  }

  /**
   * Register task output values
   * @param taskId The ID of the task producing the values
   * @param outputs The output values or mappings
   * @throws WorkflowValidationError if a value is produced by multiple sources
   */
  registerTaskOutputs(taskId: string, outputs: { valueId: string }[]): void {
    for (const output of outputs) {
      const existingProducer = this.registeredMappings.get(output.valueId);
      if (existingProducer) {
        throw new WorkflowValidationError(
          `Value ${output.valueId} is produced by multiple sources: ${existingProducer} and task ${taskId}`
        );
      }
      this.registeredMappings.set(output.valueId, {
        valueId: output.valueId,
      } as ParameterMapping);
      // Create a placeholder value for the output
      this.availableValues.set(output.valueId, {
        metadata: {
          id: output.valueId,
          description: `Output from task ${taskId}`,
        },
        value: undefined, // Value will be set when task completes
      });
    }
  }

  /**
   * Mark values as available (e.g., after a task completes)
   */
  makeValuesAvailable(values: Set<string> | string[]): void {
    const valuesToAdd = Array.isArray(values) ? values : Array.from(values);
    valuesToAdd.forEach((valueId) => {
      // Only add if not already present
      if (!this.availableValues.has(valueId)) {
        this.availableValues.set(valueId, {
          metadata: {
            id: valueId,
            description: "Dynamically added value",
          },
          value: undefined, // Value will be set later
        });
      }
    });
  }

  /**
   * Check if all required values are available
   * @throws WorkflowValidationError if any required value is unavailable
   */
  validateRequiredValuesAvailable(
    taskId: string,
    inputs: ParameterMapping[]
  ): void {
    inputs.forEach((mapping) => {
      // Skip static values (they're always available)
      if ("value" in mapping && mapping.value !== undefined) {
        return;
      }

      // Ensure required value is available
      if (!this.availableValues.has(mapping.valueId)) {
        throw new WorkflowValidationError(
          `Task ${taskId} requires value "${mapping.valueId}" which is not available when the task runs`
        );
      }
    });
  }

  /**
   * Validate that a value has a producer
   * @throws WorkflowValidationError if the value has no producer
   */
  validateValueHasProducer(valueId: string, context: string): void {
    if (!this.registeredMappings.has(valueId)) {
      throw new WorkflowValidationError(
        `${context} ${valueId} is not produced by any workflow input or task output`
      );
    }
  }

  /**
   * Validate that workflow inputs match their expected mappings
   */
  validateInputValuesMatchMappings(
    inputs: Value[],
    inputMappings: ParameterMapping[]
  ): void {
    if (inputs.length !== inputMappings.length) {
      throw new WorkflowValidationError(
        `Expected ${inputMappings.length} inputs but got ${inputs.length}`
      );
    }

    inputs.forEach((input, index) => {
      const mapping = inputMappings[index];
      if (!mapping) {
        throw new WorkflowValidationError(
          `No mapping found for workflow input at index ${index}`
        );
      }
      if (input.metadata.id !== mapping.valueId) {
        throw new WorkflowValidationError(
          `No value found for required input ${mapping.valueId}`
        );
      }
    });
  }

  /**
   * Check if a value is available
   */
  isValueAvailable(valueId: string): boolean {
    return this.availableValues.has(valueId);
  }

  /**
   * Get all available values
   */
  getAvailableValues(): Map<string, Value> {
    return new Map(this.availableValues);
  }

  /**
   * Clear all tracked values while keeping registered mappings
   */
  clearValues(): void {
    this.availableValues.clear();
  }

  /**
   * Reset the tracker completely
   */
  reset(): void {
    this.availableValues.clear();
    this.registeredMappings.clear();
  }
}
