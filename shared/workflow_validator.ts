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
    validateWorkflow(config: WorkflowConfig): void {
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

        // Validate workflow structure - this includes cycle detection
        // Using the topological sort approach from validateWorkflowStructure
        try {
            this.validateWorkflowStructure(config);
        } catch (error) {
            // If this is a dependency resolution error, convert it to a more specific cycle error
            // since we know it must be a cycle if all other validations have passed
            if (error instanceof WorkflowValidationError &&
                error.message.includes('Unable to resolve task dependencies')) {
                throw new WorkflowValidationError('Cycle detected in task dependencies');
            }
            throw error;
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
     * 
     * This function ensures:
     * 1. All required workflow inputs are present
     * 2. Each task has its required inputs available when it runs
     * 3. Tasks are executed in a valid dependency order
     */
    validateWorkflowInputs(
        inputs: Value[],
        inputMappings: ParameterMapping[],
        taskOutputMappings: ParameterMapping[][]
    ): void {
        // Validate workflow input values match their expected mappings
        this.validateInputValuesMatchMappings(inputs, inputMappings);

        // Track all available values throughout workflow execution
        const availableValues = this.initializeAvailableValues(inputs);

        // Create and process the task dependency graph
        this.validateTaskExecutionOrder(taskOutputMappings, availableValues);
    }

    /**
     * Verify that the provided input values match their required mappings
     */
    private validateInputValuesMatchMappings(inputs: Value[], inputMappings: ParameterMapping[]): void {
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
     * Create a set of initially available value IDs from workflow inputs
     */
    private initializeAvailableValues(inputs: Value[]): Set<string> {
        return new Set<string>(inputs.map(input => input.metadata.id));
    }

    /**
     * Validate task execution order using dependency analysis
     * Used for runtime validation with actual input mappings
     */
    private validateTaskExecutionOrder(
        taskOutputMappings: ParameterMapping[][],
        availableValues: Set<string>
    ): void {
        // Create a simplified temporary workflow config
        const tempConfig = this.createTemporaryWorkflowConfig(taskOutputMappings);

        // Map task indices to their outputs for validation
        const taskProducedValues = this.mapTasksToTheirOutputValues(taskOutputMappings);

        // Validate the execution order using task indices as IDs
        this.validateTopologicalExecution(
            tempConfig,
            (taskId) => parseInt(taskId),
            (taskIndex) => taskOutputMappings[taskIndex],
            taskProducedValues,
            availableValues
        );
    }

    /**
     * Create a temporary workflow config for dependency analysis
     */
    private createTemporaryWorkflowConfig(taskOutputMappings: ParameterMapping[][]): WorkflowConfig {
        return {
            id: 'temp',
            tasks: taskOutputMappings.map((mappings, index) => ({
                id: index.toString(),
                type: 'LLM',
                inputs: mappings,
                outputs: mappings.filter(m => !('value' in m && m.value !== undefined))
            })),
            inputs: [],
            outputs: []
        };
    }

    /**
     * Map task indices to their output values
     */
    private mapTasksToTheirOutputValues(
        taskOutputMappings: ParameterMapping[][]
    ): Map<string, Set<string>> {
        const taskProducedValues = new Map<string, Set<string>>();
        taskOutputMappings.forEach((outputs, taskIndex) => {
            taskProducedValues.set(taskIndex.toString(), new Set(
                outputs.map(output => output.valueId)
            ));
        });
        return taskProducedValues;
    }

    /**
     * Generic method for validating execution order using topological sort
     * Used by both runtime and save-time validation
     * This method will also detect cycles in the dependency graph
     */
    private validateTopologicalExecution<T>(
        config: WorkflowConfig,
        getTaskIdentifier: (taskId: string) => T,
        getTaskInputs: (identifier: T) => ParameterMapping[],
        taskProducedValues: Map<string, Set<string>>,
        availableValues: Set<string>
    ): void {
        const dependencyGraph = this.buildDependencyGraph(config);
        const remainingTasks = new Set(Array.from(dependencyGraph.keys()));

        // Continue processing until all tasks are validated
        while (remainingTasks.size > 0) {
            // Find tasks that have all dependencies satisfied
            const readyTasks = Array.from(remainingTasks).filter(taskId => {
                const dependencies = dependencyGraph.get(taskId);
                return dependencies && Array.from(dependencies).every(dep => !remainingTasks.has(dep));
            });

            // If no tasks are ready but we still have tasks to process, we have a dependency issue
            if (readyTasks.length === 0 && remainingTasks.size > 0) {
                // Find and report a specific cycle to help with debugging
                const cycle = this.findCycleInSubgraph(dependencyGraph, remainingTasks);
                if (cycle.length > 0) {
                    // Format the cycle for a readable error message
                    const cyclePath = cycle.join(' → ');
                    throw new WorkflowValidationError(
                        `Cycle detected in task dependencies: ${cyclePath}`
                    );
                } else {
                    // Fallback if we somehow can't identify a specific cycle
                    throw new WorkflowValidationError('Unable to resolve task dependencies due to a cycle');
                }
            }

            // Process each ready task
            for (const taskId of readyTasks) {
                const taskIdentifier = getTaskIdentifier(taskId);
                const inputMappings = getTaskInputs(taskIdentifier);

                // Verify all non-static inputs for this task are available
                this.validateInputsAvailable(taskIdentifier, inputMappings, availableValues);

                // Add this task's outputs to available values for downstream tasks
                this.addTaskOutputsToAvailableValues(taskId, taskProducedValues, availableValues);

                // Mark this task as processed
                remainingTasks.delete(taskId);
            }
        }
    }

    /**
     * Find a cycle in a subgraph of the dependency graph
     * This is used to provide detailed error messages when cycles are detected
     */
    private findCycleInSubgraph(
        graph: Map<string, Set<string>>,
        nodes: Set<string>
    ): string[] {
        // Track visited and currently-visiting nodes for DFS
        const visiting = new Set<string>();
        const visited = new Set<string>();

        // Track the path to report the cycle
        const pathStack: string[] = [];

        // Find a cycle starting from any node in the subgraph
        const findCycle = (nodeId: string): string[] => {
            // If we've already fully explored this node, no cycle from here
            if (visited.has(nodeId)) return [];

            // If we're currently visiting this node, we found a cycle!
            if (visiting.has(nodeId)) {
                // Get the cycle path from the current path stack
                const cycleStartIndex = pathStack.lastIndexOf(nodeId);
                return pathStack.slice(cycleStartIndex);
            }

            // Mark as currently visiting and add to path
            visiting.add(nodeId);
            pathStack.push(nodeId);

            // Check all dependencies for cycles
            const dependencies = graph.get(nodeId);
            if (dependencies) {
                for (const depId of dependencies) {
                    // Only follow edges to nodes in our subgraph
                    if (nodes.has(depId)) {
                        const cyclePath = findCycle(depId);
                        if (cyclePath.length > 0) {
                            return cyclePath;
                        }
                    }
                }
            }

            // No cycles found from this node, backtrack
            visiting.delete(nodeId);
            pathStack.pop();
            visited.add(nodeId);
            return [];
        };

        // Try to find a cycle starting from any node in the subgraph
        for (const nodeId of nodes) {
            const cycle = findCycle(nodeId);
            if (cycle.length > 0) {
                return cycle;
            }
        }

        // No cycle found (this shouldn't happen if called after a topological sort deadlock)
        return [];
    }

    /**
     * Validate that all required inputs are available
     * Works for both task indices (runtime) and task objects (save-time)
     */
    private validateInputsAvailable<T>(
        taskIdentifier: T,
        inputMappings: ParameterMapping[],
        availableValues: Set<string>
    ): void {
        inputMappings.forEach(mapping => {
            // Skip static values (they're always available)
            if ('value' in mapping && mapping.value !== undefined) {
                return;
            }

            // Ensure required value is available
            if (!availableValues.has(mapping.valueId)) {
                throw new WorkflowValidationError(
                    `Task ${taskIdentifier} requires value "${mapping.valueId}" which is not available when the task runs`
                );
            }
        });
    }

    /**
     * Add a task's output values to the set of available values
     */
    private addTaskOutputsToAvailableValues(
        taskId: string,
        taskProducedValues: Map<string, Set<string>>,
        availableValues: Set<string>
    ): void {
        const outputs = taskProducedValues.get(taskId);
        if (outputs) {
            outputs.forEach(value => availableValues.add(value));
        }
    }

    /**
     * Validate workflow structure at save time (without actual input values)
     * This ensures the workflow is structurally valid before execution
     * 
     * This function checks:
     * 1. Tasks can be executed in a valid order
     * 2. Each task will have its required inputs available when it runs
     *    (assuming all workflow inputs will be provided at runtime)
     * 3. No dependency cycles or missing dependencies exist
     */
    private validateWorkflowStructure(config: WorkflowConfig): void {
        // Initialize available values with workflow input IDs
        const availableValues = new Set<string>(
            config.inputs.map(input => input.valueId)
        );

        // Map tasks to their output values for validation
        const taskProducedValues = new Map<string, Set<string>>();
        config.tasks.forEach(task => {
            taskProducedValues.set(task.id, new Set(
                task.outputs.map(output => output.valueId)
            ));
        });

        // Validate the execution order using actual task objects
        this.validateTopologicalExecution(
            config,
            (taskId) => config.tasks.find(t => t.id === taskId),
            (task) => task?.inputs || [],
            taskProducedValues,
            availableValues
        );

        // Make sure all workflow outputs will be available
        this.validateWorkflowOutputsAvailability(config.outputs, availableValues);
    }

    /**
     * Validate that all workflow outputs will be available after workflow execution
     */
    private validateWorkflowOutputsAvailability(
        outputs: WorkflowConfig['outputs'],
        availableValues: Set<string>
    ): void {
        outputs.forEach(output => {
            if (!availableValues.has(output.valueId)) {
                throw new WorkflowValidationError(
                    `Workflow output "${output.valueId}" will not be available after workflow execution`
                );
            }
        });
    }
}

// Export a singleton instance for easy use
export const workflowValidator = new WorkflowValidator();