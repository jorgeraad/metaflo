import {
  WorkflowConfig,
  TaskConfig,
  ReturnMapping,
} from "../../../../shared/types";
import { WorkflowValidationError } from "../../../../shared/errors";
import { WorkflowStructureValidator } from "./workflow_structure_validator";
import { workflowConfigSchema } from "./workflow_schema";
import {
  isReference,
  extractReferencePath,
  parseReference,
} from "../../utils/reference_resolver";
/**
 * Class responsible for validating workflow configurations.
 * This validator is shared between client and server to ensure consistent validation.
 */
export class WorkflowValidator {
  private readonly structureValidator: WorkflowStructureValidator;

  constructor() {
    this.structureValidator = new WorkflowStructureValidator();
  }

  /**
   * Validate a workflow configuration.
   * Throws WorkflowValidationError if the configuration is invalid.
   */
  validateWorkflow(config: unknown) {
    this.validateReferenceWorkflowConfig(config as WorkflowConfig);
  }

  /**
   * Validate a reference-based workflow configuration
   * @param config The workflow configuration
   */
  private validateReferenceWorkflowConfig(config: WorkflowConfig): void {
    try {
      // Schema validation using Zod
      workflowConfigSchema.parse(config);
    } catch (error) {
      throw new WorkflowValidationError(
        `Invalid workflow definition: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }

    // Validate reference formats
    this.validateReferences(config);

    // Validate dependencies and detect cycles
    this.validateDependencyGraph(config);

    // Validate task input parameters
    this.validateTaskInputParameters(config);
  }

  /**
   * Validate references in a workflow configuration
   */
  private validateReferences(config: WorkflowConfig): void {
    const argNames = new Set(Object.keys(config.args));
    const taskIds = new Set(config.tasks.map((task: TaskConfig) => task.id));

    // Helper to validate a single reference string
    const validateReferenceString = (ref: string, context: string) => {
      if (ref.startsWith("args.")) {
        const argName = ref.substring(5);
        if (!argNames.has(argName)) {
          throw new WorkflowValidationError(
            `${context}: Reference to undefined argument "${argName}"`
          );
        }
      } else if (ref.startsWith("tasks.")) {
        const parts = ref.substring(6).split(".");
        if (parts.length < 2) {
          throw new WorkflowValidationError(
            `${context}: Invalid task reference format "${ref}". Expected format: "tasks.taskId.outputName"`
          );
        }

        const [taskId] = parts;
        if (!taskIds.has(taskId)) {
          throw new WorkflowValidationError(
            `${context}: Reference to undefined task "${taskId}"`
          );
        }

        // We don't validate output names as they depend on task type
        // and we'd need to know what outputs each task type produces
      } else {
        throw new WorkflowValidationError(
          `${context}: Invalid reference format "${ref}". Must start with "args." or "tasks."`
        );
      }
    };

    const tasks = config.tasks as TaskConfig[];
    // Check all task input references
    for (const task of tasks) {
      for (const [paramName, param] of Object.entries(task.inputs)) {
        // Handle $ reference format
        if (typeof param === "string" && isReference(param)) {
          const refPath = extractReferencePath(param);
          validateReferenceString(
            refPath,
            `Task "${task.id}" input "${paramName}"`
          );
        }
      }
    }
  }

  /**
   * Validate dependency graph for a workflow
   */
  private validateDependencyGraph(config: WorkflowConfig): void {
    // Validate structure (cycles, dependencies)
    this.structureValidator.validateUniqueTaskIds(config);
    this.structureValidator.validateWorkflowStructure(config);
  }

  /**
   * Validate task input parameters for a workflow
   */
  private validateTaskInputParameters(config: WorkflowConfig): void {
    // For now, we'll do basic validation. In the future, we can add more
    // extensive validation of task-specific parameters.
    for (const task of config.tasks) {
      // Ensure each task has at least some inputs
      if (!task.inputs || Object.keys(task.inputs).length === 0) {
        throw new WorkflowValidationError(
          `Task "${task.id}" must have at least one input parameter`
        );
      }

      // Check that all parameters have proper format
      for (const [paramName, param] of Object.entries(task.inputs)) {
        // String values are already validated in validateReferences if they're references
        if (typeof param === "string") {
          continue;
        }

        if (param === null) {
          throw new WorkflowValidationError(
            `Task "${task.id}" parameter "${paramName}" cannot be null`
          );
        }
      }
    }
  }

  /**
   * Validate a workflow instance with concrete arguments
   */
  validateWorkflowInstance(
    config: WorkflowConfig,
    args: Record<string, any>
  ): void {
    // Validate that all required args are provided
    const missingArgs = Object.keys(config.args).filter(
      (argName) => !(argName in args)
    );

    if (missingArgs.length > 0) {
      throw new WorkflowValidationError(
        `Missing required arguments: ${missingArgs.join(", ")}`
      );
    }

    // Validate execution order with concrete arguments
    this.structureValidator.validateExecutionOrder(config, args);
  }
}
