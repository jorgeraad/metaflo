import { Value, TaskInputs, ParameterMapping } from "../../../../shared/types";
import { WorkflowValidationError } from "../../../../shared/errors";
import {
  isReference,
  extractReferencePath,
  parseReference,
} from "../../utils/reference_resolver";

/**
 * Class responsible for tracking value production and consumption
 * throughout a workflow's lifecycle
 */
export class ValueTracker {
  private availableValues: Map<string, any>;
  private registeredReferences: Set<string>;
  private valueProducers: Map<string, string>;
  private taskSchemas: Map<string, any>;

  constructor(taskSchemas?: Map<string, any>) {
    this.availableValues = new Map();
    this.registeredReferences = new Set();
    this.valueProducers = new Map();
    this.taskSchemas = taskSchemas || new Map();
  }

  /**
   * Register task schemas to understand expected outputs by task type
   * @param schemas Map of task types to their schemas
   */
  registerTaskSchemas(schemas: Map<string, any>): void {
    this.taskSchemas = schemas;
  }

  /**
   * Register expected outputs for a task based on its type
   * @param taskId The task ID
   * @param taskType The task type (e.g., "LLM", "SEARCH")
   */
  registerExpectedTaskOutputs(taskId: string, taskType: string): void {
    const schema = this.taskSchemas.get(taskType);

    if (!schema || !schema.outputs) {
      return; // No schema or outputs defined
    }

    // Register each output defined in the schema as an available value
    for (const outputName of Object.keys(schema.outputs)) {
      const refPath = `tasks.${taskId}.${outputName}`;
      // Use null as a placeholder since the actual value isn't available yet
      this.availableValues.set(refPath, null);
    }
  }

  /**
   * Register workflow argument values
   * @param args The workflow arguments
   */
  registerWorkflowArgs(args: Record<string, any>): void {
    // Add each argument to available values
    for (const [argName, argValue] of Object.entries(args)) {
      const refPath = `args.${argName}`;
      this.availableValues.set(refPath, argValue);
    }
  }

  /**
   * Register task output values
   * Method overloads for new format and test compatibility format
   */
  registerTaskOutputs(
    taskId: string,
    outputs: Record<string, any> | Array<{ valueId: string }>
  ): void {
    for (const [outputName, outputValue] of Object.entries(outputs)) {
      const refPath = `tasks.${taskId}.${outputName}`;
      this.availableValues.set(refPath, outputValue);
    }
  }

  /**
   * Register a reference to track
   * @param reference The reference string (e.g., "args.query" or "tasks.search.results")
   */
  registerReference(reference: string): void {
    this.registeredReferences.add(reference);
  }

  /**
   * Resolve a reference to its actual value
   * @param reference Reference string to resolve
   * @returns The resolved value or undefined if not found
   */
  resolveReference(reference: string): any {
    return this.availableValues.get(reference);
  }

  /**
   * Check if all required references are available
   * Method overloads for new format and test compatibility format
   */
  validateReferencesAvailable(
    taskId: string,
    inputs: TaskInputs | Array<{ valueId: string }>
  ): void {
    for (const [paramName, param] of Object.entries(inputs)) {
      // Handle $ reference format
      if (typeof param === "string" && isReference(param)) {
        const refPath = extractReferencePath(param);

        // Parse the reference to get the scope and path
        const { scope, path } = parseReference(refPath);

        // For validation, we only check that top-level references exist
        // For tasks, this means checking if tasks.taskId.outputName exists
        // We don't validate nested properties like tasks.taskId.outputName.property
        let topLevelRef = refPath;

        if (scope === "tasks" && path.length > 1) {
          // For tasks, we only check that the output (first level) exists
          // e.g., for "tasks.taskId.output.property", we check "tasks.taskId.output"
          topLevelRef = `${scope}.${path[0]}.${path[1]}`;
        } else if (scope === "args" && path.length > 0) {
          // For args, we only check that the arg exists
          topLevelRef = `${scope}.${path[0]}`;
        }

        if (!this.isReferenceAvailable(topLevelRef)) {
          throw new WorkflowValidationError(
            `Task ${taskId} requires reference "${param}" for parameter "${paramName}" which is not available when the task runs`
          );
        }
      }
    }
  }

  /**
   * Validate that a reference has a producer
   * @throws WorkflowValidationError if the reference has no producer
   */
  validateReferenceExists(reference: string, context: string): void {
    // Parse the reference to get the scope and path
    const { scope, path } = parseReference(reference);

    // For validation, we only check that top-level references exist
    let topLevelRef = reference;

    if (scope === "tasks" && path.length > 1) {
      // For tasks, we only check that the output exists
      topLevelRef = `${scope}.${path[0]}.${path[1]}`;
    } else if (scope === "args" && path.length > 0) {
      // For args, we only check that the arg exists
      topLevelRef = `${scope}.${path[0]}`;
    }

    if (!this.availableValues.has(topLevelRef)) {
      throw new WorkflowValidationError(
        `${context} ${reference} is not produced by any workflow argument or task output`
      );
    }
  }

  /**
   * Check if a reference is available
   */
  isReferenceAvailable(reference: string): boolean {
    return this.availableValues.has(reference);
  }

  /**
   * Get all available references and their values
   */
  getAvailableValues(): Map<string, any> {
    return new Map(this.availableValues);
  }

  /**
   * Clear all tracked values
   */
  clearValues(): void {
    this.availableValues.clear();
  }

  /**
   * Reset the tracker completely
   */
  reset(): void {
    this.availableValues.clear();
    this.registeredReferences.clear();
    this.valueProducers.clear();
  }
}
