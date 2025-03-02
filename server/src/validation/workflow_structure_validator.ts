import { WorkflowConfig, Value, ParameterMapping, TaskConfig } from '../../../shared/types';
import { WorkflowValidationError } from '../../../shared/errors';
import { DependencyGraph } from './dependency_graph';
import { ValueTracker } from './value_tracker';

/**
 * Class responsible for validating the structural integrity of workflows
 */
export class WorkflowStructureValidator {
    /**
     * Validate that tasks have unique IDs
     */
    validateUniqueTaskIds(config: WorkflowConfig): void {
        const taskIds = new Set<string>();
        for (const task of config.tasks) {
            if (taskIds.has(task.id)) {
                throw new WorkflowValidationError(`Duplicate task ID: ${task.id}`);
            }
            taskIds.add(task.id);
        }
    }

    /**
     * Validate that value IDs are uniquely produced and required values have producers
     */
    validateValueProduction(config: WorkflowConfig): void {
        const valueTracker = new ValueTracker();

        // Register workflow inputs
        valueTracker.registerWorkflowInputs(config.inputs);

        // Register task outputs
        for (const task of config.tasks) {
            valueTracker.registerTaskOutputs(task.id, task.outputs);
        }

        // Check task inputs
        for (const task of config.tasks) {
            for (const input of task.inputs) {
                // Skip static values
                if ('value' in input && input.value !== undefined) {
                    continue;
                }
                valueTracker.validateValueHasProducer(input.valueId, `Task ${task.id} requires input`);
            }
        }

        // Check workflow outputs
        for (const output of config.outputs) {
            valueTracker.validateValueHasProducer(output.valueId, `Workflow output`);
        }
    }

    /**
     * Validate workflow structure including dependency cycles and task execution order
     */
    validateWorkflowStructure(config: WorkflowConfig): void {
        // Create dependency graph
        const graph = DependencyGraph.fromWorkflowConfig(config);

        // Initialize value tracker with workflow inputs
        const valueTracker = new ValueTracker();
        valueTracker.registerWorkflowInputs(config.inputs);

        // Create map of tasks by ID for quick lookup
        const tasksById = new Map(config.tasks.map(task => [task.id, task]));

        // Map tasks to their output values
        const taskProducedValues = new Map<string, Set<string>>();
        config.tasks.forEach(task => {
            taskProducedValues.set(task.id, new Set(
                task.outputs.map(output => output.valueId)
            ));
        });

        // Process tasks in dependency order
        const remainingTasks = new Set(graph.getNodes());

        // Continue processing until all tasks are validated
        while (remainingTasks.size > 0) {
            // Find tasks that have all dependencies satisfied
            const readyTasks = graph.getReadyNodes(remainingTasks);

            // If no tasks are ready but we still have tasks to process, we have a dependency issue
            if (readyTasks.length === 0 && remainingTasks.size > 0) {
                // Find and report a specific cycle
                const cycle = graph.findCycle(remainingTasks);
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
                const task = tasksById.get(taskId);
                if (!task) continue;

                // Verify all non-static inputs for this task are available
                valueTracker.validateRequiredValuesAvailable(taskId, task.inputs);

                // Add this task's outputs to available values for downstream tasks
                const outputs = taskProducedValues.get(taskId);
                if (outputs) {
                    valueTracker.makeValuesAvailable(outputs);
                }

                // Mark this task as processed
                remainingTasks.delete(taskId);
            }
        }

        // Make sure all workflow outputs will be available
        for (const output of config.outputs) {
            if (!valueTracker.isValueAvailable(output.valueId)) {
                throw new WorkflowValidationError(
                    `Workflow output "${output.valueId}" will not be available after workflow execution`
                );
            }
        }
    }

    /**
     * Validate task execution order at runtime
     * 
     * @param tasks Array of task configurations
     * @param inputs Actual input values provided to the workflow
     */
    validateTaskExecutionOrder(
        tasks: TaskConfig[],
        inputs: Value[]
    ): void {
        const valueTracker = new ValueTracker();

        // Register input values as available
        valueTracker.registerWorkflowInputs(inputs);

        // Register any static values from task inputs
        tasks.forEach(task => {
            task.inputs.forEach(input => {
                if ('value' in input && input.value !== undefined) {
                    valueTracker.makeValuesAvailable([input.valueId]);
                }
            });
        });

        // Process tasks in dependency order based on their inputs/outputs
        let progress = true;
        const pendingTasks = new Set(tasks.map(t => t.id));
        const taskMap = new Map(tasks.map(t => [t.id, t]));

        while (pendingTasks.size > 0 && progress) {
            progress = false;

            // Find tasks that can run with available values
            const tasksToProcess = Array.from(pendingTasks).filter(taskId => {
                const task = taskMap.get(taskId);
                if (!task) return false;

                // Check if all required inputs are available
                return task.inputs.every(input => {
                    // Skip if this is a static value
                    if ('value' in input && input.value !== undefined) {
                        return true;
                    }
                    // Otherwise, check if the value is available
                    return valueTracker.isValueAvailable(input.valueId);
                });
            });

            // Process ready tasks
            for (const taskId of tasksToProcess) {
                const task = taskMap.get(taskId);
                if (!task) continue;

                // Make this task's outputs available for downstream tasks
                valueTracker.makeValuesAvailable(task.outputs.map(output => output.valueId));

                // Mark task as processed
                pendingTasks.delete(taskId);
                progress = true;
            }
        }

        // Check for remaining tasks that couldn't be processed
        if (pendingTasks.size > 0) {
            const missingTasks = Array.from(pendingTasks).join(', ');
            throw new WorkflowValidationError(
                `Unable to execute all tasks due to missing input values. Remaining tasks: ${missingTasks}`
            );
        }
    }
}
