import {
  Value,
  ParameterMapping,
  TaskConfig,
  WorkflowConfig,
} from "../../../../shared/types";
import { WorkflowValidationError } from "../../../../shared/errors";
import { workflowSchema } from "./workflow_schema";
import { DependencyGraph } from "./dependency_graph";
import { ValueTracker } from "./value_tracker";
import { WorkflowStructureValidator } from "./workflow_structure_validator";
import { validateStaticTaskInput } from "./task_schemas";
import { TaskType } from "../../../../shared/types";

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
  validateWorkflow(config: unknown): asserts config is WorkflowConfig {
    try {
      // Schema validation using Zod
      workflowSchema.parse(config);
    } catch (error) {
      throw new WorkflowValidationError(
        `Invalid workflow definition: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }

    // After Zod validation, we know config has the correct shape
    const typedConfig = config as WorkflowConfig;

    // Additional custom validations
    this.validateConfig(typedConfig);
  }

  /**
   * Perform additional custom validations on the workflow config
   */
  private validateConfig(config: WorkflowConfig): void {
    // Basic structure validation
    if (!config.id) {
      throw new WorkflowValidationError("Workflow config missing id");
    }

    if (!Array.isArray(config.inputs)) {
      throw new WorkflowValidationError("Workflow config missing inputs array");
    }

    if (!Array.isArray(config.outputs)) {
      throw new WorkflowValidationError(
        "Workflow config missing outputs array"
      );
    }

    if (!Array.isArray(config.tasks)) {
      throw new WorkflowValidationError("Workflow config missing tasks array");
    }

    // Validate that tasks have unique IDs
    this.structureValidator.validateUniqueTaskIds(config);

    // Validate value IDs are unique across workflow inputs and task outputs
    this.structureValidator.validateValueProduction(config);

    // Validate workflow structure - this includes cycle detection
    try {
      this.structureValidator.validateWorkflowStructure(config);
    } catch (error) {
      // Re-throw the error
      throw error;
    }

    // Add validation for static inputs in tasks
    this.validateStaticTaskInputs(config.tasks);
  }

  /**
   * Validates all static inputs defined in task configurations
   */
  private validateStaticTaskInputs(tasks: TaskConfig[]): void {
    for (const task of tasks) {
      for (const inputMapping of task.inputs) {
        // Only validate mappings that have static values
        if ("value" in inputMapping && inputMapping.value !== undefined) {
          const value: Value = {
            metadata: {
              id: inputMapping.valueId,
              description: inputMapping.description,
            },
            value: inputMapping.value,
          };

          try {
            validateStaticTaskInput(
              task.type as TaskType,
              inputMapping.parameterName,
              value
            );
          } catch (error) {
            throw new WorkflowValidationError(
              `Static input validation failed for task "${task.id}": ${
                error instanceof Error ? error.message : String(error)
              }`
            );
          }
        }
      }
    }
  }

  /**
   * Validate only dynamic workflow inputs at runtime
   */
  validateWorkflowInputs(
    inputs: Value[],
    inputMappings: ParameterMapping[],
    tasks: TaskConfig[]
  ): void {
    const valueTracker = new ValueTracker();

    // First register any static values from input mappings
    const staticInputMappings = inputMappings.filter(
      (mapping) => "value" in mapping && mapping.value !== undefined
    );
    valueTracker.registerStaticValues(staticInputMappings);

    // Then register dynamic workflow inputs
    const dynamicInputMappings = inputMappings.filter(
      (mapping) => !("value" in mapping) || mapping.value === undefined
    );
    const dynamicInputs = inputs.filter((input) =>
      dynamicInputMappings.some(
        (mapping) => mapping.valueId === input.metadata.id
      )
    );
    valueTracker.registerWorkflowInputs(dynamicInputs, dynamicInputMappings);

    // Only validate execution order for tasks with dynamic inputs
    const tasksWithDynamicInputs = tasks.filter((task) =>
      task.inputs.some(
        (input) => !("value" in input) || input.value === undefined
      )
    );

    this.structureValidator.validateTaskExecutionOrder(
      tasksWithDynamicInputs,
      inputs
    );
  }
}

// Export a singleton instance for easy use
export const workflowValidator: WorkflowValidator = new WorkflowValidator();
