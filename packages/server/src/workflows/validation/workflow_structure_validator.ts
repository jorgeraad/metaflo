import {
  WorkflowConfigNew,
  ParameterReference,
  TaskConfigNew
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
  validateUniqueTaskIds(config: WorkflowConfigNew): void {
    const taskIds = new Set<string>();
    for (const task of config.tasks) {
      if (taskIds.has(task.id)) {
        throw new WorkflowValidationError(`Duplicate task ID: ${task.id}`);
      }
      taskIds.add(task.id);
    }
  }

  /**
   * Validate workflow structure including dependency cycles
   */
  validateWorkflowStructure(config: WorkflowConfigNew): void {
    this.validateReferenceBasedWorkflowStructure(config);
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
      if (task.type === "LLM") {
        validReferences.add(`tasks.${task.id}.generatedContent`);
        validReferences.add(`tasks.${task.id}.metadata`);
      } else if (task.type === "SEARCH") {
        validReferences.add(`tasks.${task.id}.results`);
        validReferences.add(`tasks.${task.id}.metadata`);
      } else if (task.type === "LOOP") {
        validReferences.add(`tasks.${task.id}.iterations`);
        validReferences.add(`tasks.${task.id}.result`);
      } else if (task.type === "WORKFLOW") {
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

      if (reference.startsWith("args.")) {
        const argName = reference.substring(5);
        isValid = argName in config.args;
      } else if (reference.startsWith("tasks.")) {
        // For tasks, we'll just check if the task exists and assume the output is valid
        const parts = reference.substring(6).split(".");
        if (parts.length === 2) {
          const [taskId] = parts;
          isValid = config.tasks.some((task) => task.id === taskId);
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
   * Validate execution order for a workflow at runtime
   *
   * @param config The workflow configuration
   * @param args The workflow arguments provided at runtime
   */
  validateExecutionOrder(
    config: WorkflowConfigNew,
    args: Record<string, any>
  ): void {
    const valueTracker = new ValueTracker();
    
    // Register workflow arguments
    valueTracker.registerWorkflowArgs(args);
    
    // Create a dependency graph
    const graph = DependencyGraph.fromNewWorkflowConfig(config);
    
    // Create map of tasks by ID for quick lookup
    const tasksById = new Map(
      config.tasks.map((task) => [task.id, task])
    );
    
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
        
        // Verify all references in this task's inputs are available
        valueTracker.validateReferencesAvailable(taskId, task.inputs);
        
        // Simulate task completion by registering mock outputs
        // In a real validator, we'd have more specific outputs based on task type
        const mockOutputs: Record<string, any> = {
          output: `Sample output from ${taskId}`,
        };
        
        // Add more specific mock outputs based on task type
        if (task.type === "LLM") {
          mockOutputs.generatedContent = `Generated content from ${taskId}`;
          mockOutputs.metadata = { tokens: 100 };
        } else if (task.type === "SEARCH") {
          mockOutputs.results = [`Result 1 from ${taskId}`, `Result 2 from ${taskId}`];
          mockOutputs.metadata = { totalResults: 2 };
        } else if (task.type === "LOOP") {
          mockOutputs.iterations = 3;
          mockOutputs.result = [`Item 1 from ${taskId}`, `Item 2 from ${taskId}`];
        }
        
        // Register the outputs for downstream tasks
        valueTracker.registerTaskOutputs(taskId, mockOutputs);
        
        // Mark this task as processed
        remainingTasks.delete(taskId);
      }
    }
    
    // Validate that all workflow return references can be resolved
    for (const [returnName, returnMapping] of Object.entries(config.returns)) {
      const { reference } = returnMapping;
      valueTracker.validateReferenceExists(reference, `Workflow return "${returnName}"`);
    }
  }
}