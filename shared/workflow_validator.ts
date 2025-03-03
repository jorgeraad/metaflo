import { WorkflowConfig, Value, ParameterMapping } from './types';
import { WorkflowValidationError } from './errors';
import Ajv from 'ajv';
import workflowSchema from './config/workflow-schema.json';

/**
 * Class responsible for validating workflow configurations.
 * This validator is shared between client and server to ensure consistent validation.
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
     * Build a dependency graph between tasks based on their value dependencies
     */
    private buildDependencyGraph(
        config: WorkflowConfig,
        skipStaticValues: boolean = true
    ): Map<string, Set<string>> {
        const graph = new Map<string, Set<string>>();
        const valueProducers = new Map<string, string>();

        // Initialize graph with task IDs
        for (const task of config.tasks) {
            graph.set(task.id, new Set());

            // Map which values each task produces
            task.outputs.forEach(output => {
                valueProducers.set(output.valueId, task.id);
            });
        }

        // For each task, find its dependencies based on required input values
        for (const task of config.tasks) {
            const requiredValues = task.inputs
                .filter(mapping => !skipStaticValues || !('value' in mapping && mapping.value !== undefined))
                .map(mapping => mapping.valueId);

            // For each required value, find tasks that produce it
            for (const valueId of requiredValues) {
                const producerTaskId = valueProducers.get(valueId);
                if (producerTaskId && producerTaskId !== task.id) {
                    graph.get(task.id)!.add(producerTaskId);
                }
            }
        }

        return graph;
    }

    /**
     * Detect cycles in the workflow task dependency graph
     */
    private detectCycle(config: WorkflowConfig): boolean {
        const graph = this.buildDependencyGraph(config);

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
        for (const taskId of graph.keys()) {
            if (dfs(taskId)) return true;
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
        taskOutputMappings: ParameterMapping[][]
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

        // Initialize set of available values with workflow inputs
        const availableValues = new Set<string>(inputs.map(input => input.metadata.id));

        // Create a temporary workflow config to reuse dependency graph building
        const tempConfig = {
            id: 'temp',
            tasks: taskOutputMappings.map((mappings, index) => ({
                id: index.toString(),
                inputs: mappings,
                outputs: mappings.filter(m => !('value' in m && m.value !== undefined))
            })),
            inputs: [],
            outputs: []
        };

        const graph = this.buildDependencyGraph(tempConfig);
        const remainingTasks = new Set(Array.from(graph.keys()));

        // Track which values each task produces
        const taskProducedValues = new Map<string, Set<string>>();
        taskOutputMappings.forEach((outputs, taskIndex) => {
            taskProducedValues.set(taskIndex.toString(), new Set(
                outputs.map(output => output.valueId)
            ));
        });

        // Process tasks in dependency order
        while (remainingTasks.size > 0) {
            const readyTasks = Array.from(remainingTasks).filter(taskId => {
                const deps = graph.get(taskId);
                return deps && Array.from(deps).every(dep => !remainingTasks.has(dep));
            });

            if (readyTasks.length === 0 && remainingTasks.size > 0) {
                throw new WorkflowValidationError('Unable to resolve task dependencies');
            }

            for (const taskId of readyTasks) {
                const taskIndex = parseInt(taskId);
                // Validate this task's inputs are available
                const inputMappings = taskOutputMappings[taskIndex];
                inputMappings.forEach(mapping => {
                    if ('value' in mapping && mapping.value !== undefined) {
                        return; // Skip static values
                    }

                    if (!availableValues.has(mapping.valueId)) {
                        throw new WorkflowValidationError(
                            `Task ${taskIndex} requires value "${mapping.valueId}" which is not available when the task runs`
                        );
                    }
                });

                // Add this task's outputs to available values
                const outputs = taskProducedValues.get(taskId);
                if (outputs) {
                    outputs.forEach(value => availableValues.add(value));
                }

                remainingTasks.delete(taskId);
            }
        }
    }
}

// Export a singleton instance for easy use
export const workflowValidator = new WorkflowValidator();