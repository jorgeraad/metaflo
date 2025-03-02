import { WorkflowConfig } from './model/workflow';
import { WorkflowValidationError } from './errors';
import { Value, ParameterMapping, Task } from './tasks/task';
import Ajv from 'ajv';
import workflowSchema from '../config/workflow-schema.json';

/**
 * Class responsible for validating workflow configurations
 */
export class WorkflowValidator {
    private readonly ajv: Ajv;
    private readonly validate: ReturnType<Ajv['compile']>;

    constructor() {
        this.ajv = new Ajv();
        this.validate = this.ajv.compile(workflowSchema);
    }

    /**
     * Validate a workflow configuration.
     * Throws WorkflowValidationError if the configuration is invalid.
     */
    async validateWorkflow(config: WorkflowConfig): Promise<void> {
        // Schema validation
        if (!this.validate(config)) {
            throw new WorkflowValidationError(
                `Invalid workflow definition: ${JSON.stringify(this.validate.errors)}`
            );
        }

        // Additional custom validations
        this.validateConfig(config);
    }

    /**
     * Perform additional custom validations on the workflow config
     */
    private validateConfig(config: WorkflowConfig): void {
        // Basic structure validation
        if (!config.id) {
            throw new WorkflowValidationError('Workflow config missing id');
        }

        if (!Array.isArray(config.inputs)) {
            throw new WorkflowValidationError('Workflow config missing inputs array');
        }

        if (!Array.isArray(config.outputs)) {
            throw new WorkflowValidationError('Workflow config missing outputs array');
        }

        if (!Array.isArray(config.tasks)) {
            throw new WorkflowValidationError('Workflow config missing tasks array');
        }

        // Validate that tasks have unique IDs
        const taskIds = new Set<string>();
        for (const task of config.tasks) {
            if (taskIds.has(task.id)) {
                throw new WorkflowValidationError(`Duplicate task ID: ${task.id}`);
            }
            taskIds.add(task.id);
        }

        // Validate value IDs are unique across workflow inputs and task outputs
        this.validateValueIdsAreUnique(config);

        // Check for cycles in task dependencies
        if (this.detectCycle(config)) {
            throw new WorkflowValidationError('Cycle detected in task dependencies');
        }
    }

    /**
     * Detect cycles in the workflow task dependency graph
     */
    private detectCycle(config: WorkflowConfig): boolean {
        // Build dependency graph based on values
        const graph: Map<string, Set<string>> = new Map();

        // Initialize graph with task IDs
        for (const task of config.tasks) {
            graph.set(task.id, new Set());
        }

        // For each task, find its dependencies based on required input values
        for (const task of config.tasks) {
            const requiredValueIds = new Set(
                task.inputs
                    .filter(mapping => !('value' in mapping && mapping.value !== undefined))
                    .map(mapping => mapping.valueId)
            );

            // For each required value, find tasks that produce it
            for (const valueId of requiredValueIds) {
                for (const otherTask of config.tasks) {
                    // Skip self-reference
                    if (otherTask.id === task.id) continue;

                    // If otherTask produces this value, add it as a dependency
                    if (otherTask.outputs.some(out => out.valueId === valueId)) {
                        graph.get(task.id)!.add(otherTask.id);
                    }
                }
            }
        }

        // Perform cycle detection with DFS
        const visited = new Set<string>();
        const visiting = new Set<string>();

        const dfs = (taskId: string): boolean => {
            if (visited.has(taskId)) return false;
            if (visiting.has(taskId)) return true;

            visiting.add(taskId);
            const dependencies = graph.get(taskId) || new Set();
            for (const depId of dependencies) {
                if (dfs(depId)) return true;
            }

            visiting.delete(taskId);
            visited.add(taskId);
            return false;
        };

        // Check every task as a potential cycle start point
        for (const task of config.tasks) {
            if (dfs(task.id)) return true;
        }

        return false;
    }

    /**
     * Validate that value IDs are uniquely produced and all required values have producers
     */
    private validateValueIdsAreUnique(config: WorkflowConfig): void {
        const valueProducers = new Map<string, string>();

        // Register workflow inputs
        for (const input of config.inputs) {
            valueProducers.set(input.valueId, 'workflow-input');
        }

        // Register task outputs
        for (const task of config.tasks) {
            for (const output of task.outputs) {
                const existingProducer = valueProducers.get(output.valueId);
                if (existingProducer) {
                    throw new WorkflowValidationError(
                        `Value ${output.valueId} is produced by multiple sources: ${existingProducer} and task ${task.id}`
                    );
                }
                valueProducers.set(output.valueId, `task-${task.id}`);
            }
        }

        // Validate that every task input and workflow output has a producer

        // Check task inputs
        for (const task of config.tasks) {
            for (const input of task.inputs) {
                // Skip static values
                if ('value' in input && input.value !== undefined) {
                    continue;
                }

                if (!valueProducers.has(input.valueId)) {
                    throw new WorkflowValidationError(
                        `Task ${task.id} requires input ${input.valueId} which is not produced by any workflow input or task output`
                    );
                }
            }
        }

        // Check workflow outputs
        for (const output of config.outputs) {
            if (!valueProducers.has(output.valueId)) {
                throw new WorkflowValidationError(
                    `Workflow output ${output.valueId} is not produced by any workflow input or task output`
                );
            }
        }
    }

    /**
     * Validate workflow inputs at runtime
     * This is separate from configuration validation because it depends on actual input values
     */
    validateWorkflowInputs(
        inputs: Value[],
        inputMappings: ParameterMapping[],
        tasks: Task<any, any>[]
    ): void {
        // Check that we have all required inputs based on input mappings
        if (inputs.length !== inputMappings.length) {
            throw new WorkflowValidationError(`Expected ${inputMappings.length} inputs but got ${inputs.length}`);
        }

        // Validate that input values match their mappings
        inputs.forEach((input, index) => {
            const mapping = inputMappings[index];
            if (!mapping) {
                throw new WorkflowValidationError(`No mapping found for workflow input at index ${index}`);
            }
            if (input.metadata.id !== mapping.valueId) {
                throw new WorkflowValidationError(`No value found for required input ${mapping.valueId}`);
            }
        });

        const providedValueIds = new Set<string>(inputs.map(input => input.metadata.id));

        // Check that all tasks will have their required inputs
        for (const task of tasks) {
            for (const inputMapping of task.inputParameterMappings) {
                // Skip validation if this input has a static value defined
                if ('value' in inputMapping && inputMapping.value !== undefined) {
                    continue;
                }

                // If this input isn't provided directly as a workflow input
                // then it must be produced by some other task in the workflow
                if (!providedValueIds.has(inputMapping.valueId)) {
                    // Check if any task produces this value
                    const isProducedBySomeTask = tasks.some(otherTask =>
                        otherTask.id !== task.id &&
                        otherTask.outputParameterMappings.some(out => out.valueId === inputMapping.valueId)
                    );

                    if (!isProducedBySomeTask) {
                        throw new WorkflowValidationError(
                            `Task ${task.id} requires input "${inputMapping.valueId}" but it is not provided as a workflow input, not produced by any task, and has no static value`
                        );
                    }
                }
            }
        }
    }
}

// Export a singleton instance for easy use
export const workflowValidator = new WorkflowValidator();