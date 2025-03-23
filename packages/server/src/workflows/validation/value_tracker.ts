import { Value, ParameterInput, ParameterReference, ParameterValue } from "../../../../shared/types";
import { WorkflowValidationError } from "../../../../shared/errors";

/**
 * Class responsible for tracking value production and consumption
 * throughout a workflow's lifecycle using the reference-based parameter system.
 */
export class ValueTracker {
  private availableValues: Map<string, any>;
  private registeredReferences: Set<string>;

  constructor() {
    this.availableValues = new Map();
    this.registeredReferences = new Set();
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
   * @param taskId The ID of the task producing the values
   * @param outputs The output values
   */
  registerTaskOutputs(taskId: string, outputs: Record<string, any>): void {
    // Add each output to available values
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
   * @throws WorkflowValidationError if any required reference is unavailable
   */
  validateReferencesAvailable(taskId: string, inputs: Record<string, ParameterInput>): void {
    for (const [paramName, param] of Object.entries(inputs)) {
      // Skip value parameters (they're always available)
      if (param.type === 'value') {
        continue;
      }

      // Ensure required reference is available
      const reference = (param as ParameterReference).reference;
      if (!this.availableValues.has(reference)) {
        throw new WorkflowValidationError(
          `Task ${taskId} requires reference "${reference}" for parameter "${paramName}" which is not available when the task runs`
        );
      }
    }
  }

  /**
   * Validate that a reference has a producer
   * @throws WorkflowValidationError if the reference has no producer
   */
  validateReferenceExists(reference: string, context: string): void {
    if (!this.availableValues.has(reference)) {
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
  }
}