import {
  WorkflowConfig,
  TaskConfig,
  TaskInputs,
} from "../../../../shared/types";
import { WorkflowValidationError } from "../../../../shared/errors";
import { DependencyGraph } from "./dependency_graph";
import { ValueTracker } from "./value_tracker";
import {
  extractReferencePath,
  isReference,
  parseReference,
} from "../../utils/reference_resolver";
import { taskSchemaMap } from "./task_schemas";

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
   * Validate workflow structure including dependency cycles
   */
  validateWorkflowStructure(config: WorkflowConfig): void {
    // Build dependency graph
    const dependencies: Record<string, Set<string>> = {};

    for (const task of config.tasks) {
      dependencies[task.id] = new Set<string>();

      for (const input of Object.values(task.inputs)) {
        // Handle $ reference format
        if (typeof input === "string" && isReference(input)) {
          const refPath = extractReferencePath(input);
          const { scope, path } = parseReference(refPath);

          if (scope === "tasks") {
            const taskId = path[0];
            dependencies[task.id].add(taskId);
          }
        }
      }
    }

    // Check for cycles
    const visited = new Set<string>();
    const recStack = new Set<string>();

    for (const taskId of Object.keys(dependencies)) {
      if (this.isCyclic(taskId, dependencies, visited, recStack)) {
        throw new WorkflowValidationError(
          `Cyclic dependency detected in workflow: task ${Array.from(
            recStack
          ).join(" → ")} → ${taskId}`
        );
      }
    }

    // Validate that return references point to valid task outputs or args
    this.validateReturnReferences(config);
  }

  /**
   * Validate that all workflow return references point to valid tasks or args
   */
  validateReturnReferences(config: WorkflowConfig): void {
    const taskIds = new Set(config.tasks.map((task) => task.id));
    const argNames = new Set(Object.keys(config.args));

    for (const [returnName, returnDef] of Object.entries(config.returns)) {
      const reference = returnDef.reference;
      if (reference.startsWith("tasks.")) {
        const parts = reference.substring(6).split(".");
        if (parts.length < 2) {
          throw new WorkflowValidationError(
            `Invalid task reference in return "${returnName}": ${reference}`
          );
        }
        const taskId = parts[0];
        if (!taskIds.has(taskId)) {
          throw new WorkflowValidationError(
            `Return "${returnName}" references undefined task: ${taskId}`
          );
        }
      } else if (reference.startsWith("args.")) {
        const argName = reference.substring(5);
        if (!argNames.has(argName)) {
          throw new WorkflowValidationError(
            `Return "${returnName}" references undefined argument: ${argName}`
          );
        }
      } else {
        throw new WorkflowValidationError(
          `Invalid reference format in return "${returnName}": ${reference}`
        );
      }
    }
  }

  /**
   * Validate execution order with concrete arguments
   * Verifies that all task dependencies are satisfied by the execution order
   */
  validateExecutionOrder(
    config: WorkflowConfig,
    args: Record<string, any>
  ): void {
    if (!config.tasks || config.tasks.length === 0) {
      return; // No tasks to validate
    }

    const valueTracker = new ValueTracker();

    // Create task schema map for the value tracker
    const taskTypeSchemas = new Map();

    // Hardcoded output mappings for known task types
    // This ensures consistent output field registration even if schema inspection fails
    const knownTaskOutputs: Record<string, Record<string, boolean>> = {
      LLM: {
        generatedContent: true,
        metadata: true,
      },
      SEARCH: {
        searchResults: true,
        metadata: true,
      },
      LOOP: {
        results: true,
        metadata: true,
      },
      WORKFLOW: {
        result: true,
        metadata: true,
      },
      FOR_EACH: {
        results: true,
        metadata: true,
      },
    };

    for (const [taskType, schemas] of Object.entries(taskSchemaMap)) {
      // Extract output schema information for each task type
      const outputs: Record<string, boolean> = {
        ...(knownTaskOutputs[taskType] || {}),
      };

      // Also try to get outputs from schema for any additional fields
      if (schemas.outputSchema) {
        try {
          // Try to access schema shape for Zod schemas
          const schemaShape = (schemas.outputSchema as any)._def?.shape;
          if (schemaShape) {
            for (const outputName of Object.keys(schemaShape)) {
              outputs[outputName] = true;
            }
          }
        } catch (e) {
          // Fallback if shape access fails - we already have hardcoded outputs
          console.warn(
            `Could not extract schema shape for task type ${taskType}`
          );
        }
      }

      taskTypeSchemas.set(taskType, { outputs });
    }

    // Register the task schemas with the value tracker
    valueTracker.registerTaskSchemas(taskTypeSchemas);

    // Register workflow arguments
    valueTracker.registerWorkflowArgs(args);

    // Create a dependency graph
    const graph = DependencyGraph.fromWorkflowConfig(config);

    // Create map of tasks by ID for quick lookup
    const tasksById = new Map(config.tasks.map((task) => [task.id, task]));

    // Process tasks in dependency order
    const remainingTasks = new Set(graph.getNodes());

    // Continue processing until all tasks are validated
    while (remainingTasks.size > 0) {
      // Find tasks that have all dependencies satisfied
      const readyTasks = graph.getReadyNodes(remainingTasks);

      if (readyTasks.length === 0 && remainingTasks.size > 0) {
        throw new WorkflowValidationError(
          `Circular dependency or missing dependencies detected between: ${Array.from(
            remainingTasks
          ).join(", ")}`
        );
      }

      // Process each ready task
      for (const taskId of readyTasks) {
        const task = tasksById.get(taskId)!;

        // Validate that all references are available
        try {
          valueTracker.validateReferencesAvailable(taskId, task.inputs);
        } catch (error) {
          throw new WorkflowValidationError(
            `Execution order validation failed: ${
              error instanceof Error ? error.message : String(error)
            }`
          );
        }

        // Register expected outputs for this task based on its type
        valueTracker.registerExpectedTaskOutputs(taskId, task.type);

        // For backward compatibility, still register a dummy output
        valueTracker.registerTaskOutputs(taskId, {
          output: `mocked_output_for_${taskId}`,
        });

        // Remove task from remaining tasks
        remainingTasks.delete(taskId);
      }
    }

    // Validate that all workflow return references can be resolved
    for (const [returnName, returnMapping] of Object.entries(config.returns)) {
      const { reference } = returnMapping;
      valueTracker.validateReferenceExists(
        reference,
        `Workflow return "${returnName}"`
      );
    }
  }

  private isCyclic(
    taskId: string,
    dependencies: Record<string, Set<string>>,
    visited: Set<string>,
    recStack: Set<string>
  ): boolean {
    if (!visited.has(taskId)) {
      visited.add(taskId);
      recStack.add(taskId);

      for (const neighbor of dependencies[taskId]) {
        if (
          !visited.has(neighbor) &&
          this.isCyclic(neighbor, dependencies, visited, recStack)
        ) {
          return true;
        } else if (recStack.has(neighbor)) {
          return true;
        }
      }
    }
    recStack.delete(taskId);
    return false;
  }
}
