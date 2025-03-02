import { WorkflowConfig, Value, ParameterMapping } from '../../../shared/types';
import { WorkflowValidationError } from '../../../shared/errors';

/**
 * Class responsible for tracking value production and consumption
 * throughout a workflow's lifecycle.
 */
export class ValueTracker {
    private valueProducers = new Map<string, string>();
    private availableValues = new Set<string>();

    /**
     * Register workflow input values
     */
    registerWorkflowInputs(inputs: WorkflowConfig['inputs'] | Value[]): void {
        for (const input of inputs) {
            const valueId = 'valueId' in input ? input.valueId : input.metadata.id;
            this.valueProducers.set(valueId, 'workflow-input');
            this.availableValues.add(valueId);
        }
    }

    /**
     * Register task output values
     * @param taskId The ID of the task producing the values
     * @param outputs The output values or mappings
     * @throws WorkflowValidationError if a value is produced by multiple sources
     */
    registerTaskOutputs(taskId: string, outputs: { valueId: string }[]): void {
        for (const output of outputs) {
            const existingProducer = this.valueProducers.get(output.valueId);
            if (existingProducer) {
                throw new WorkflowValidationError(
                    `Value ${output.valueId} is produced by multiple sources: ${existingProducer} and task ${taskId}`
                );
            }
            this.valueProducers.set(output.valueId, `task-${taskId}`);
            this.availableValues.add(output.valueId);
        }
    }

    /**
     * Mark values as available (e.g., after a task completes)
     */
    makeValuesAvailable(values: Set<string> | string[]): void {
        if (Array.isArray(values)) {
            values.forEach(v => this.availableValues.add(v));
        } else {
            values.forEach(v => this.availableValues.add(v));
        }
    }

    /**
     * Check if all required values are available
     * @throws WorkflowValidationError if any required value is unavailable
     */
    validateRequiredValuesAvailable(
        taskId: string,
        inputs: ParameterMapping[]
    ): void {
        inputs.forEach(mapping => {
            // Skip static values (they're always available)
            if ('value' in mapping && mapping.value !== undefined) {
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
        if (!this.valueProducers.has(valueId)) {
            throw new WorkflowValidationError(
                `${context} ${valueId} is not produced by any workflow input or task output`
            );
        }
    }

    /**
     * Validate that workflow inputs match their expected mappings
     */
    validateInputValuesMatchMappings(inputs: Value[], inputMappings: ParameterMapping[]): void {
        if (inputs.length !== inputMappings.length) {
            throw new WorkflowValidationError(`Expected ${inputMappings.length} inputs but got ${inputs.length}`);
        }

        inputs.forEach((input, index) => {
            const mapping = inputMappings[index];
            if (!mapping) {
                throw new WorkflowValidationError(`No mapping found for workflow input at index ${index}`);
            }
            if (input.metadata.id !== mapping.valueId) {
                throw new WorkflowValidationError(`No value found for required input ${mapping.valueId}`);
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
     * Get a list of all available values
     */
    getAvailableValues(): string[] {
        return Array.from(this.availableValues);
    }

    /**
     * Get a list of all registered value producers
     */
    getValueProducers(): Map<string, string> {
        return new Map(this.valueProducers);
    }
}
