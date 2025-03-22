import { 
  Value, 
  TaskType, 
  ParameterInput,
  TaskInputs,
  ParameterReference,
  ParameterValue
} from "../../../shared/types";
import { TaskInput, TaskOutput } from "../workflows/validation/task_schemas";
import { TaskValidator } from "../workflows/validation/task_validator";
import { ExecutionContext, resolveReference } from "../utils/reference_resolver";

export { Value, TaskConfig } from "../../../shared/types";

/**
 * Context information for task execution
 */
export interface TaskContext {
  /** The task run ID for this task */
  taskRunId: string;
  /** The root task run ID this task is executing within */
  rootTaskRunId: string;
  /** Optional parent task run ID for nested tasks */
  parentTaskRunId?: string;
}

export abstract class Task<
  TInputs extends Record<string, any> = Record<string, any>,
  TOutputs extends Record<string, any> = Record<string, any>,
> {
  private validator: TaskValidator;
  context: TaskContext;

  constructor(
    readonly id: string,
    readonly inputs: TaskInputs,
    context: TaskContext
  ) {
    this.validator = new TaskValidator(this.getTaskType(), this.id);
    this.context = context;
  }

  abstract getTaskType(): TaskType;

  abstract run(inputs: TInputs): Promise<TOutputs>;

  /**
   * Get the parent task run ID if available
   */
  getParentTaskRunId(): string | undefined {
    return this.context?.parentTaskRunId;
  }

  /**
   * Resolves input references to their actual values
   * @param context Execution context containing args and task outputs
   * @returns Record of resolved input values
   */
  async resolveInputs(context: ExecutionContext): Promise<Record<string, any>> {
    const resolvedInputs = {} as Record<string, any>;
    
    for (const [paramName, paramInput] of Object.entries(this.inputs)) {
      if ("type" in paramInput && paramInput.type === 'value') {
        // Static value
        resolvedInputs[paramName] = (paramInput as ParameterValue).value;
      } else if ("type" in paramInput && paramInput.type === 'reference') {
        // Reference to another value
        const reference = (paramInput as ParameterReference).reference;
        const resolvedValue = resolveReference(reference, context);
        
        if (resolvedValue === undefined) {
          throw new Error(`Reference "${reference}" could not be resolved for task ${this.id}`);
        }
        
        resolvedInputs[paramName] = resolvedValue;
      }
    }
    
    return resolvedInputs;
  }

  /**
   * Execute the task with the given execution context
   * @param context Execution context containing args and task outputs
   * @returns Task output object
   */
  async execute(context: ExecutionContext): Promise<Record<string, any>> {
    try {
      // Resolve input references
      const taskInputs = await this.resolveInputs(context);

      // Execute task and validate outputs
      const result = await this.run(taskInputs as TInputs);
      //this.validator.validateOutput(result);

      return result;
    } catch (error) {
      throw new Error(
        `Task execution failed for ${String(this.getTaskType())} task ${this.id}: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  /**
   * Validates static input values that are defined in the task configuration
   */
  validateStaticInputs(): void {
    // Extract static values from inputs
    const staticInputs = Object.entries(this.inputs)
      .filter(([_, input]) => "type" in input && input.type === 'value')
      .map(([paramName, input]) => ({
        parameterName: paramName,
        valueId: `${this.id}_${paramName}`,
        description: `Static value for ${paramName}`,
        value: (input as ParameterValue).value
      }));
    
    this.validator.validateStaticInputs(staticInputs);
  }
}
