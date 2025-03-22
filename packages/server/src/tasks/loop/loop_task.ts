import { Task, TaskContext } from "../task";
import { TaskType, TaskInputs } from "../../../../shared/types";
import { ExecutionContext } from "../../utils/reference_resolver";
import { WorkflowState } from "../../workflows/workflow_state";

/**
 * Task for executing loops with dynamic iteration counts and conditions
 *
 */
export class LoopTask extends Task<Record<string, any>, Record<string, any>> {
  private allResults: any[] = [];
  private currentIteration: number = 0;
  private maxIterations: number = 10; // Default max iterations

  /**
   * Creates a new Loop task instance
   * @param id Unique identifier for the task
   * @param inputs Input parameter mappings (includes items, condition, etc.)
   * @param context Execution context information
   */
  constructor(id: string, inputs: TaskInputs, context: TaskContext) {
    super(id, inputs, context);
  }

  /**
   * Gets the task type
   * @returns Loop task type
   */
  getTaskType(): TaskType {
    return TaskType.LOOP;
  }

  /**
   * Runs the loop task with resolved inputs
   * @param inputs Object containing resolved input values
   * @returns Promise resolving to task outputs
   */
  async run(inputs: Record<string, any>): Promise<Record<string, any>> {
    // Initialize loop parameters
    this.maxIterations = inputs.maxIterations || 10;
    this.allResults = [];
    this.currentIteration = 0;

    // Get items to iterate over (if provided)
    const items = inputs.items || [];

    // Get initial loop state
    let loopState = inputs.initialState || {};

    // Check for iteratee function - task to run on each iteration
    const iteratee = inputs.iteratee;
    if (!iteratee) {
      throw new Error(
        "Loop task requires an iteratee function or task reference"
      );
    }

    // Initialize result
    let finalResult = null;

    // Main loop execution
    let continueLoop = this.checkCondition(
      inputs.condition,
      loopState,
      this.currentIteration
    );

    while (continueLoop && this.currentIteration < this.maxIterations) {
      try {
        // Get current item if iterating over a collection
        const currentItem =
          Array.isArray(items) && items.length > 0
            ? items[this.currentIteration % items.length]
            : null;

        // Create context for this iteration
        const iterationContext = {
          index: this.currentIteration,
          state: loopState,
          item: currentItem,
        };

        // Execute the iteratee function
        // This should be replaced with the actual execution mechanism
        // that works with the execution service
        const result = {
          output: `Result for iteration ${this.currentIteration}`,
          newState: { ...loopState, counter: (loopState.counter || 0) + 1 },
        };

        // Update loop state
        loopState = result.newState || loopState;

        // Store result
        this.allResults.push(result);
        finalResult = result;

        // Increment counter
        this.currentIteration++;

        // Check if we should continue looping
        continueLoop = this.checkCondition(
          inputs.condition,
          loopState,
          this.currentIteration
        );
      } catch (error) {
        throw new Error(
          `Loop iteration ${this.currentIteration} failed: ${error}`
        );
      }
    }

    // Return both final result and all results
    return {
      result: finalResult,
      allResults: this.allResults,
      iterations: this.currentIteration,
      state: loopState,
    };
  }

  /**
   * Checks if the loop should continue based on condition
   * @param condition The condition to evaluate
   * @param state Current loop state
   * @param iteration Current iteration count
   * @returns Boolean indicating whether to continue looping
   */
  private checkCondition(
    condition: any,
    state: any,
    iteration: number
  ): boolean {
    // If no condition is provided, default to a count-based approach
    if (!condition) {
      return true; // Will be limited by maxIterations
    }

    // If condition is a function, evaluate it
    if (typeof condition === "function") {
      return condition(state, iteration);
    }

    // If condition is a boolean, use it directly
    if (typeof condition === "boolean") {
      return condition;
    }

    // If condition is an object with a property called 'condition'
    if (
      condition &&
      typeof condition === "object" &&
      "condition" in condition
    ) {
      return Boolean(condition.condition);
    }

    // Default fallback - continue loop
    return true;
  }
}
