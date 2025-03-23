import {
  WorkflowConfig,
  ParameterInput,
  ParameterReference,
  TaskConfig,
  ReturnMapping,
} from "../../../../shared/types";
import { WorkflowValidationError } from "../../../../shared/errors";
import { WorkflowStructureValidator } from "./workflow_structure_validator";
import { workflowConfigSchema } from "./workflow_schema";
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
   *
   * This method validates reference-based workflow formats only.
   */
  validateWorkflow(config: unknown) {
    // Handle reference-based workflow validation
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
        if (parts.length !== 2) {
          throw new WorkflowValidationError(
            `${context}: Invalid task reference format "${ref}". Expected format: "tasks.taskId.outputName"`
          );
        }

        const [taskId, outputName] = parts;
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
        if ("type" in param && param.type === "reference") {
          validateReferenceString(
            (param as ParameterReference).reference,
            `Task "${task.id}" input "${paramName}"`
          );
        }
      }
    }

    // Check all return references
    for (const [returnName, returnDef] of Object.entries(config.returns)) {
      validateReferenceString(
        (returnDef as ReturnMapping).reference,
        `Workflow return "${returnName}"`
      );
    }
  }

  /**
   * Validate the task dependency graph for a workflow
   */
  private validateDependencyGraph(config: WorkflowConfig): void {
    // Use the structure validator to validate the workflow structure
    this.structureValidator.validateReferenceBasedWorkflowStructure(config);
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

      // Check that all parameters have proper type discriminators
      for (const [paramName, param] of Object.entries(task.inputs)) {
        if (!param || typeof param !== "object") {
          throw new WorkflowValidationError(
            `Task "${task.id}" parameter "${paramName}" must be an object`
          );
        }

        if (!("type" in param)) {
          throw new WorkflowValidationError(
            `Task "${task.id}" parameter "${paramName}" is missing the 'type' property`
          );
        }

        if ((param as ParameterInput).type === "reference") {
          if (!("reference" in param)) {
            throw new WorkflowValidationError(
              `Task "${task.id}" parameter "${paramName}" is a reference but missing the 'reference' property`
            );
          }
        } else if ((param as ParameterInput).type === "value") {
          if (!("value" in param)) {
            throw new WorkflowValidationError(
              `Task "${task.id}" parameter "${paramName}" is a value but missing the 'value' property`
            );
          }

          // Validate the value based on task type and parameter name
          // This is where we'd add task-specific validation in the future
        } else {
          throw new WorkflowValidationError(
            `Task "${task.id}" parameter "${paramName}" has invalid type: ${(param as any).type}`
          );
        }
      }
    }
  }

  /**
   * Validate workflow inputs for a workflow
   * @param workflowArgs The workflow arguments provided at runtime
   * @param config The workflow configuration
   */
  validateWorkflowArgs(
    workflowArgs: Record<string, any>,
    config: WorkflowConfig
  ): void {
    // Check for required arguments
    for (const [argName, argDef] of Object.entries(config.args)) {
      if (!(argName in workflowArgs)) {
        throw new WorkflowValidationError(
          `Missing required workflow argument: ${argName}`
        );
      }
    }

    // Check for extra arguments
    for (const argName of Object.keys(workflowArgs)) {
      if (!(argName in config.args)) {
        throw new WorkflowValidationError(
          `Unknown workflow argument: ${argName}`
        );
      }
    }
  }
}
