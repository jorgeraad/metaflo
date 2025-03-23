import {
  Value,
  TaskConfig,
  WorkflowConfig,
  WorkflowConfigNew,
  TaskInputs,
  ParameterInput,
  ParameterReference,
  ParameterValue
} from "../../../../shared/types";
import { WorkflowValidationError } from "../../../../shared/errors";
import { workflowSchema, workflowConfigNewSchema, ParameterMapping } from "./workflow_schema";
import { DependencyGraph } from "./dependency_graph";
import { ValueTracker } from "./value_tracker";
import { WorkflowStructureValidator } from "./workflow_structure_validator";
import { validateStaticTaskInput } from "./task_schemas";
import { TaskType } from "../../../../shared/types";
import { convertLegacyWorkflow } from "../workflow_converter";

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
   * This method supports both legacy (value ID based) and new (reference based) workflow formats.
   * It automatically detects the format based on the structure.
   */
  validateWorkflow(config: unknown) {
    // First, determine if this is a legacy or new workflow config
    if (this.isNewWorkflowConfig(config)) {
      // Handle new reference-based workflow validation
      this.validateNewWorkflowConfig(config as WorkflowConfigNew);
    } else {
      // Handle legacy workflow validation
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
  }
  
  /**
   * Determines if a config is a new reference-based workflow config
   */
  private isNewWorkflowConfig(config: unknown): boolean {
    if (typeof config !== 'object' || config === null) {
      return false;
    }
    
    // Check for expected structure of new workflow config
    const { args, tasks, returns } = config as any;
    return (
      // Check if it has args, tasks, returns
      typeof args === 'object' && 
      Array.isArray(tasks) && 
      typeof returns === 'object' &&
      // Ensure it doesn't have the legacy properties
      !('inputs' in config) &&
      !('outputs' in config)
    );
  }
  
  /**
   * Validate a new reference-based workflow configuration
   * @param config The new workflow configuration
   */
  private validateNewWorkflowConfig(config: WorkflowConfigNew): void {
    try {
      // Schema validation using Zod
      workflowConfigNewSchema.parse(config);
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
   * Perform additional custom validations on the workflow config
   */
  private validateConfig(config: WorkflowConfig): void {
    // Basic structure validation
    // We don't require an ID in the workflow config anymore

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
   * Validate references in a new workflow configuration
   */
  private validateReferences(config: WorkflowConfigNew): void {
    const argNames = new Set(Object.keys(config.args));
    const taskIds = new Set(config.tasks.map(task => task.id));
    
    // Helper to validate a single reference string
    const validateReferenceString = (ref: string, context: string) => {
      if (ref.startsWith('args.')) {
        const argName = ref.substring(5);
        if (!argNames.has(argName)) {
          throw new WorkflowValidationError(
            `${context}: Reference to undefined argument "${argName}"`
          );
        }
      } else if (ref.startsWith('tasks.')) {
        const parts = ref.substring(6).split('.');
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
    
    // Check all task input references
    for (const task of config.tasks) {
      for (const [paramName, param] of Object.entries(task.inputs)) {
        if ('type' in param && param.type === 'reference') {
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
        returnDef.reference,
        `Workflow return "${returnName}"`
      );
    }
  }
  
  /**
   * Validate the task dependency graph for a reference-based workflow
   */
  private validateDependencyGraph(config: WorkflowConfigNew): void {
    // Use the structure validator to validate the workflow structure
    this.structureValidator.validateReferenceBasedWorkflowStructure(config);
  }
  
  /**
   * Validate task input parameters for a reference-based workflow
   */
  private validateTaskInputParameters(config: WorkflowConfigNew): void {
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
        if (!param || typeof param !== 'object') {
          throw new WorkflowValidationError(
            `Task "${task.id}" parameter "${paramName}" must be an object`
          );
        }
        
        if (!('type' in param)) {
          throw new WorkflowValidationError(
            `Task "${task.id}" parameter "${paramName}" is missing the 'type' property`
          );
        }
        
        if ((param as ParameterInput).type === 'reference') {
          if (!('reference' in param)) {
            throw new WorkflowValidationError(
              `Task "${task.id}" parameter "${paramName}" is a reference but missing the 'reference' property`
            );
          }
        } else if ((param as ParameterInput).type === 'value') {
          if (!('value' in param)) {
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
   * Validate only dynamic workflow inputs at runtime
   * @deprecated This method is for legacy workflow validation and will be removed
   * after the migration to reference-based workflows is complete.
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

    this.structureValidator.validateTaskExecutionOrder(tasks, inputs);
  }
  
  /**
   * Validate workflow inputs for a reference-based workflow
   * @param workflowArgs The workflow arguments provided at runtime
   * @param config The workflow configuration
   */
  validateWorkflowArgs(
    workflowArgs: Record<string, any>, 
    config: WorkflowConfigNew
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
