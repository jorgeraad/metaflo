import { Task } from "../tasks/task";
import { WorkflowConfig, Value, ParameterMapping } from "../../../shared/types";
import { WorkflowValidationError, WorkflowExecutionError } from "../errors";

export class WorkflowState {
  public valueStore: Map<string, Value>;
  public pendingTasks: Map<string, Task<any, any>>;
  public waitingForValues: Map<string, Set<string>>;
  public completedTasks: Set<string>;
  public runningTasks: Set<string>;
  public failedTasks: Set<string>;
  public readonly workflowRunId: string;

  readonly inputMappings: ParameterMapping[];
  readonly outputMappings: ParameterMapping[];
  readonly tasks: Task<any, any>[];

  constructor(
    readonly config: WorkflowConfig,
    tasks: Task<any, any>[],
    workflowRunId: string
  ) {
    this.valueStore = new Map();
    this.pendingTasks = new Map();
    this.waitingForValues = new Map();
    this.completedTasks = new Set();
    this.runningTasks = new Set();
    this.failedTasks = new Set();
    this.workflowRunId = workflowRunId;

    // Store config mappings
    this.inputMappings = config.inputs;
    this.outputMappings = config.outputs;
    this.tasks = tasks;

    // Initialize static values at workflow creation time
    this.initializeStaticValues();
  }

  /**
   * Initialize static values from task input mappings at workflow creation time
   */
  private initializeStaticValues(): void {
    // Initialize any static values from task input mappings
    for (const task of this.tasks) {
      for (const mapping of task.inputParameterMappings) {
        // Only initialize static values that have a defined value
        if ("value" in mapping && mapping.value !== undefined) {
          // Store static values in the value store for future validation
          this.valueStore.set(mapping.valueId, {
            metadata: {
              id: mapping.valueId,
              description: mapping.description || "Static value",
            },
            value: mapping.value,
          });
        }
      }
    }
  }

  /**
   * Setup task dependencies based on input/output relationships
   */
  public setupTaskDependencies(): void {
    this.pendingTasks.clear();
    this.waitingForValues.clear();

    // Add all tasks to pending tasks map
    for (const task of this.tasks) {
      this.pendingTasks.set(task.context.taskRunId, task);
    }

    // For each task, determine which values it's waiting for
    for (const task of this.tasks) {
      for (const inputMapping of task.inputParameterMappings) {
        const valueId = inputMapping.valueId;

        // Skip if there's a static value defined
        if ("value" in inputMapping && inputMapping.value !== undefined) {
          continue;
        }

        // If this value isn't in the store yet, add task to waiting list
        if (!this.valueStore.has(valueId)) {
          if (!this.waitingForValues.has(valueId)) {
            this.waitingForValues.set(valueId, new Set());
          }
          this.waitingForValues.get(valueId)!.add(task.context.taskRunId);
        }
      }
    }
  }

  /**
   * Checks if a task can start based on its input dependencies
   */
  public canTaskStart(task: Task<any, any>): boolean {
    // Check if all required input values are available
    for (const inputMapping of task.inputParameterMappings) {
      // Skip if input has a static value
      if ("value" in inputMapping && inputMapping.value !== undefined) {
        continue;
      }
      // If any required value is missing, task cannot start
      if (!this.valueStore.has(inputMapping.valueId)) {
        return false;
      }
    }
    return true;
  }

  /**
   * Find tasks that are ready to run based on available inputs
   */
  public findReadyTasks(): Task<any, any>[] {
    const readyTasks: Task<any, any>[] = [];
    for (const [taskId, task] of this.pendingTasks.entries()) {
      if (
        !this.runningTasks.has(taskId) &&
        !this.completedTasks.has(taskId) &&
        this.canTaskStart(task)
      ) {
        readyTasks.push(task);
      }
    }
    return readyTasks;
  }

  /**
   * Mark a task as running
   */
  public markTaskAsRunning(taskId: string): void {
    if (!this.pendingTasks.has(taskId)) {
      throw new Error(`Task ${taskId} is not pending`);
    }
    this.runningTasks.add(taskId);
  }

  /**
   * Complete a task and store its output values
   */
  public completeTask(taskId: string, outputs: Value[]): void {
    if (!this.runningTasks.has(taskId)) {
      throw new Error(`Task ${taskId} is not running`);
    }

    // Add outputs to value store
    outputs.forEach((value) => {
      console.log(
        `[WorkflowState] Task ${taskId} produced value: ${value.metadata.id}`
      );
      this.valueStore.set(value.metadata.id, value);
    });

    // Mark task as completed
    this.completedTasks.add(taskId);
    this.runningTasks.delete(taskId);
    this.pendingTasks.delete(taskId);
  }

  /**
   * Mark a task as failed in the workflow state
   */
  public failTask(taskId: string, error?: Error | string): void {
    if (this.runningTasks.has(taskId)) {
      this.runningTasks.delete(taskId);
    } else if (this.pendingTasks.has(taskId)) {
      this.pendingTasks.delete(taskId);
    }
    this.failedTasks.add(taskId);
  }

  /**
   * Get the current workflow status
   */
  public getStatus(): "RUNNING" | "COMPLETED" | "FAILED" {
    if (this.pendingTasks.size > 0 || this.runningTasks.size > 0) {
      return "RUNNING";
    }
    return "COMPLETED";
  }

  /**
   * Get workflow outputs based on output mappings
   */
  public getOutputs(): Value[] {
    return this.outputMappings.map((mapping) => {
      const value = this.valueStore.get(mapping.valueId);
      if (!value) {
        throw new WorkflowExecutionError(
          `No value found for workflow output ${mapping.valueId}`
        );
      }
      return value;
    });
  }

  /**
   * Get the task definition from the config
   */
  public getTaskDefinition(taskId: string) {
    return this.config.tasks.find((t) => t.id === taskId);
  }

  /**
   * Reset workflow state for a new run
   */
  public reset(): void {
    // Keep only static values in the valueStore
    const staticValueIds = new Set<string>();
    for (const task of this.tasks) {
      for (const mapping of task.inputParameterMappings) {
        if ("value" in mapping && mapping.value !== undefined) {
          staticValueIds.add(mapping.valueId);
        }
      }
    }

    // Clear non-static values
    for (const valueId of Array.from(this.valueStore.keys())) {
      if (!staticValueIds.has(valueId)) {
        this.valueStore.delete(valueId);
      }
    }

    this.completedTasks.clear();
    this.runningTasks.clear();
  }

  /**
   * Set workflow inputs in the value store
   */
  public setInputs(inputs: Value[]): void {
    inputs.forEach((input, index) => {
      const mapping = this.inputMappings[index];
      if (!mapping) {
        throw new WorkflowValidationError(
          `No mapping found for workflow input at index ${index}`
        );
      }
      console.log(`[WorkflowState] Setting input value: ${mapping.valueId}`);
      this.valueStore.set(mapping.valueId, {
        metadata: {
          id: mapping.valueId,
          description: mapping.description,
        },
        value: input.value,
      });
    });
  }

  /**
   * Check if the workflow is complete
   */
  public isComplete(): boolean {
    return this.pendingTasks.size === 0 && this.runningTasks.size === 0;
  }

  /**
   * Check if the workflow has any failed tasks
   */
  public hasFailedTasks(): boolean {
    return this.failedTasks.size > 0;
  }
}
