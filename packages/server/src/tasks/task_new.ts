import { TaskType, TaskInputs } from "../../../shared/types";
import { ExecutionContext } from "../utils/reference_resolver";
import { TaskContext } from "./task";

/**
 * Interface for tasks using the new reference-based parameter system
 */
export interface TaskNew<TInputs = any, TOutputs = any> {
  /**
   * Unique identifier for the task
   */
  id: string;
  
  /**
   * Input parameter mappings
   */
  inputs: TaskInputs;
  
  /**
   * Execution context information
   */
  context: TaskContext;
  
  /**
   * Executes the task using the execution context for reference resolution
   * @param context Execution context containing args and task outputs
   * @returns Promise resolving to task outputs
   */
  execute(context: ExecutionContext): Promise<Record<string, any>>;
  
  /**
   * Runs the task with resolved inputs
   * @param inputs Object containing resolved input values
   * @returns Promise resolving to task outputs
   */
  run(inputs: Record<string, any>): Promise<Record<string, any>>;
  
  /**
   * Gets the task type
   * @returns Task type enum value
   */
  getTaskType(): TaskType;
}

/**
 * Abstract base class for tasks using the new reference-based parameter system
 */
export abstract class TaskBase implements TaskNew {
  /**
   * Creates a new task instance
   * @param id Unique identifier for the task
   * @param inputs Input parameter mappings
   * @param context Execution context information
   */
  constructor(
    readonly id: string,
    readonly inputs: TaskInputs,
    readonly context: TaskContext
  ) {}
  
  /**
   * Gets the task type
   * @returns Task type enum value
   */
  abstract getTaskType(): TaskType;
  
  /**
   * Runs the task with resolved inputs
   * @param inputs Object containing resolved input values
   * @returns Promise resolving to task outputs
   */
  abstract run(inputs: Record<string, any>): Promise<Record<string, any>>;
  
  /**
   * Resolves input references using the execution context
   * @param context Execution context for resolving references
   * @returns Promise resolving to object with resolved input values
   */
  async resolveInputs(context: ExecutionContext): Promise<Record<string, any>> {
    const resolvedInputs: Record<string, any> = {};
    
    for (const [paramName, paramInput] of Object.entries(this.inputs)) {
      if (paramInput.type === 'value') {
        resolvedInputs[paramName] = paramInput.value;
      } else if (paramInput.type === 'reference') {
        const { reference } = paramInput;
        const resolvedValue = await import('../utils/reference_resolver')
          .then(mod => mod.resolveReference(reference, context));
        
        if (resolvedValue === undefined) {
          throw new Error(
            `Reference "${reference}" could not be resolved for task ${this.id}, parameter "${paramName}"`
          );
        }
        
        resolvedInputs[paramName] = resolvedValue;
      }
    }
    
    return resolvedInputs;
  }
  
  /**
   * Executes the task using the execution context for reference resolution
   * @param context Execution context containing args and task outputs
   * @returns Promise resolving to task outputs
   */
  async execute(context: ExecutionContext): Promise<Record<string, any>> {
    // Resolve input references
    const taskInputs = await this.resolveInputs(context);
    
    // Execute task
    try {
      return await this.run(taskInputs);
    } catch (error) {
      throw new Error(
        `Task execution failed for ${String(this.getTaskType())} task ${this.id}: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }
  }
}