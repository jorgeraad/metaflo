import { WorkflowConfig, Value, ParameterMapping, TaskConfig } from '../../../shared/types';
import { WorkflowValidationError } from '../../../shared/errors';
import Ajv from 'ajv';
import workflowSchema from '../../config/workflow-schema.json';
import { DependencyGraph } from './dependency_graph';
import { ValueTracker } from './value_tracker';
import { WorkflowStructureValidator } from './workflow_structure_validator';

/**
 * Class responsible for validating workflow configurations.
 * This validator is shared between client and server to ensure consistent validation.
 */
export class WorkflowValidator {
    private readonly ajv: Ajv;
    private readonly validate: ReturnType<Ajv['compile']>;
    private readonly structureValidator: WorkflowStructureValidator;

    constructor() {
        // Add allowUnionTypes: true to fix the strict mode warning
        this.ajv = new Ajv({ allowUnionTypes: true });
        this.validate = this.ajv.compile(workflowSchema);
        this.structureValidator = new WorkflowStructureValidator();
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
        tasks: TaskConfig[]
    ): void {
        // Create value tracker
        const valueTracker = new ValueTracker();

        // Validate workflow input values match their expected mappings
        valueTracker.validateInputValuesMatchMappings(inputs, inputMappings);

        // Validate task execution order
        this.structureValidator.validateTaskExecutionOrder(tasks, inputs);
    }
}

// Export a singleton instance for easy use
export const workflowValidator = new WorkflowValidator();