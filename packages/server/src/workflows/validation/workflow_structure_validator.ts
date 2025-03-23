import {
  WorkflowConfig,
  WorkflowConfigNew,
  Value,
  ParameterMapping,
  TaskConfig,
  ParameterReference
} from "../../../../shared/types";
import { WorkflowValidationError } from "../../../../shared/errors";
import { DependencyGraph } from "./dependency_graph";
import { ValueTracker } from "./value_tracker";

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

    // Register workflow inputs - for config inputs, the input itself is the mapping
    valueTracker.registerWorkflowInputs(
      config.inputs.map((input) => ({
        metadata: {
          id: input.valueId,
          description: input.description,
        },
        value: "value" in input ? input.value : undefined,
      })),
      config.inputs
    );

    // Register task outputs
    for (const task of config.tasks) {
      valueTracker.registerTaskOutputs(task.id, task.outputs);
    }

    // Check task inputs
    for (const task of config.tasks) {
      for (const input of task.inputs) {
        // Skip static values
        if ("value" in input && input.value !== undefined) {
          continue;
        }
        valueTracker.validateValueHasProducer(
          input.valueId,
          `Task ${task.id} requires input`
        );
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
    const valueTracker = new ValueTracker();

    // Register workflow inputs
    valueTracker.registerWorkflowInputs(
      config.inputs.map((input) => ({
        metadata: {
          id: input.valueId,
          description: input.description,
        },
        value: "value" in input ? input.value : undefined,
      })),
      config.inputs
    );

    // Create dependency graph
    const graph = DependencyGraph.fromWorkflowConfig(config);

    // Create map of tasks by ID for quick lookup
    const tasksById = new Map(config.tasks.map((task) => [task.id, task]));

    // Map tasks to their output values
    const taskProducedValues = new Map<string, Set<string>>();
    config.tasks.forEach((task) => {
      taskProducedValues.set(
        task.id,
        new Set(task.outputs.map((output) => output.valueId))
      );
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
          const cyclePath = cycle.join(" → ");
          throw new WorkflowValidationError(
            `Cycle detected in task dependencies: ${cyclePath}`
          );
        } else {
          // Fallback if we somehow can't identify a specific cycle
          throw new WorkflowValidationError(
            "Unable to resolve task dependencies due to a cycle"
          );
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
   * Validate the structure of a reference-based workflow
   */
  validateReferenceBasedWorkflowStructure(config: WorkflowConfigNew): void {
    // Create dependency graph
    const graph = DependencyGraph.fromNewWorkflowConfig(config);
    
    // Check for cycles in the dependency graph
    const nodes = graph.getNodes();
    const remainingNodes = new Set(nodes);
    
    // While there are still nodes to process
    while (remainingNodes.size > 0) {
      // Find nodes with all dependencies satisfied
      const readyNodes = graph.getReadyNodes(remainingNodes);
      
      // If no nodes are ready but we still have nodes, we have a cycle
      if (readyNodes.length === 0 && remainingNodes.size > 0) {
        const cycle = graph.findCycle(remainingNodes);
        if (cycle.length > 0) {
          // Format cycle for error message
          const cyclePath = cycle.join(" → ");
          throw new WorkflowValidationError(
            `Cycle detected in task dependencies: ${cyclePath}`
          );
        } else {
          throw new WorkflowValidationError(
            "Unable to resolve task dependencies due to a cycle"
          );
        }
      }
      
      // Remove ready nodes from remaining nodes
      for (const nodeId of readyNodes) {
        remainingNodes.delete(nodeId);
      }
    }
    
    // Validate that return references point to valid task outputs or args
    this.validateReturnReferences(config);
  }
  
  /**
   * Validate return references in a reference-based workflow
   */
  private validateReturnReferences(config: WorkflowConfigNew): void {
    // Build a set of valid references (args and task outputs)
    const validReferences = new Set<string>();
    
    // Add args references
    for (const argName of Object.keys(config.args)) {
      validReferences.add(`args.${argName}`);
    }
    
    // Add task output references (we can only approximate this without knowing all output fields)
    for (const task of config.tasks) {
      // Assume common output fields based on task type
      // In a real implementation, this would be more precise
      if (task.type === 'LLM') {
        validReferences.add(`tasks.${task.id}.generatedContent`);
        validReferences.add(`tasks.${task.id}.metadata`);
      } else if (task.type === 'SEARCH') {
        validReferences.add(`tasks.${task.id}.results`);
        validReferences.add(`tasks.${task.id}.metadata`);
      } else if (task.type === 'LOOP') {
        validReferences.add(`tasks.${task.id}.iterations`);
        validReferences.add(`tasks.${task.id}.result`);
      } else if (task.type === 'WORKFLOW') {
        validReferences.add(`tasks.${task.id}.output`);
      }
      
      // Fallback - every task has a generic output
      validReferences.add(`tasks.${task.id}.output`);
    }
    
    // Check that all return references are valid
    for (const [returnName, returnDef] of Object.entries(config.returns)) {
      const { reference } = returnDef;
      
      // For simplicity, we'll just check if the reference starts with a valid prefix
      // In a more robust implementation, we'd check the exact reference
      let isValid = false;
      
      if (reference.startsWith('args.')) {
        const argName = reference.substring(5);
        isValid = argName in config.args;
      } else if (reference.startsWith('tasks.')) {
        // For tasks, we'll just check if the task exists and assume the output is valid
        const parts = reference.substring(6).split('.');
        if (parts.length === 2) {
          const [taskId] = parts;
          isValid = config.tasks.some(task => task.id === taskId);
        }
      }
      
      if (!isValid) {
        throw new WorkflowValidationError(
          `Workflow return "${returnName}" refers to an invalid reference: ${reference}`
        );
      }
    }
  }
  
  /**
   * Validate task execution order at runtime
   *
   * @deprecated This method is for legacy workflow validation and will be removed
   * after the migration to reference-based workflows is complete.
   *
   * @param tasks Array of task configurations
   * @param inputs Actual input values provided to the workflow
   */
  validateTaskExecutionOrder(tasks: TaskConfig[], inputs: Value[]): void {
    const valueTracker = new ValueTracker();

    // Register workflow inputs with their mappings
    const inputMappings = inputs.map((input) => ({
      valueId: input.metadata.id,
      description: input.metadata.description,
      parameterName: input.metadata.id, // Use ID as parameter name for workflow inputs
    }));

    valueTracker.registerWorkflowInputs(inputs, inputMappings);

    // Process tasks in dependency order based on their inputs/outputs
    let progress = true;
    const pendingTasks = new Set(tasks.map((t) => t.id));
    const taskMap = new Map(tasks.map((t) => [t.id, t]));

    while (pendingTasks.size > 0 && progress) {
      progress = false;

      // Find tasks that can run with available values
      const tasksToProcess = Array.from(pendingTasks).filter((taskId) => {
        const task = taskMap.get(taskId);
        if (!task) return false;

        // Check if all required inputs are available
        return task.inputs.every((input) => {
          // Skip if this is a static value
          if ("value" in input && input.value !== undefined) {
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
        valueTracker.makeValuesAvailable(
          task.outputs.map((output) => output.valueId)
        );

        // Mark task as processed
        pendingTasks.delete(taskId);
        progress = true;
      }
    }

    // Check for remaining tasks that couldn't be processed
    if (pendingTasks.size > 0) {
      const missingTasks = Array.from(pendingTasks).join(", ");
      throw new WorkflowValidationError(
        `Unable to execute all tasks due to missing input values. Remaining tasks: ${missingTasks}`
      );
    }
  }
  
  /**
   * Validate execution order for a reference-based workflow at runtime
   * 
   * @param config The workflow configuration
   * @param args The workflow arguments provided at runtime
   */
  validateReferenceBasedExecutionOrder(
    config: WorkflowConfigNew,
    args: Record<string, any>
  ): void {
    // Create a dependency graph
    const graph = DependencyGraph.fromNewWorkflowConfig(config);
    
    // Track which task outputs are available (initially none)
    const availableTaskOutputs = new Set<string>();
    
    // Track which tasks have been completed
    const completedTasks = new Set<string>();
    
    // Helper to check if a reference is available
    const isReferenceAvailable = (reference: string): boolean => {
      if (reference.startsWith('args.')) {
        const argName = reference.substring(5);
        return argName in args;
      } else if (reference.startsWith('tasks.')) {
        const taskId = reference.substring(6).split('.')[0];
        return completedTasks.has(taskId);
      }
      return false;
    };
    
    // Get all task IDs
    const allTaskIds = new Set(config.tasks.map(task => task.id));
    
    // Process tasks in dependency order
    let progress = true;
    while (allTaskIds.size > 0 && progress) {
      progress = false;
      
      // Find tasks that can be executed
      const readyTaskIds = Array.from(allTaskIds).filter(taskId => {
        const task = config.tasks.find(t => t.id === taskId);
        if (!task) return false;
        
        // Check if all input references are available
        return Object.values(task.inputs).every(param => {
          if ((param as any).type === 'value') {
            // Static values are always available
            return true;
          } else if ((param as any).type === 'reference') {
            // Check if the reference is available
            return isReferenceAvailable((param as ParameterReference).reference);
          }
          return false;
        });
      });
      
      // Process ready tasks
      for (const taskId of readyTaskIds) {
        // Mark task as completed
        completedTasks.add(taskId);
        allTaskIds.delete(taskId);
        progress = true;
      }
    }
    
    // Check if all tasks were processed
    if (allTaskIds.size > 0) {
      const remainingTasks = Array.from(allTaskIds).join(', ');
      throw new WorkflowValidationError(
        `Unable to execute all tasks due to missing input values. Remaining tasks: ${remainingTasks}`
      );
    }
  }
}
