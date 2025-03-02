import { Value, ParameterMapping, Task } from '../tasks/task';
import { WorkflowConfig } from '../../../shared/types';
import { WorkflowValidationError } from '../errors';

export { WorkflowConfig } from '../../../shared/types';

export class WorkflowEngine {
  private valueStore: Map<string, Value>;
  private pendingTasks: Map<string, Task<any, any>>;
  private waitingForValues: Map<string, Set<string>>;
  private completedTasks: Set<string>;
  private runningTasks: Set<string>;

  public onTaskStart?: (taskId: string) => Promise<void>;
  public onTaskComplete?: (taskId: string, output: any) => Promise<void>;
  public onTaskError?: (taskId: string, error: Error) => Promise<void>;

  constructor(
    readonly inputMappings: ParameterMapping[],
    readonly outputMappings: ParameterMapping[],
    readonly tasks: Task<any, any>[]
  ) {
    this.valueStore = new Map();
    this.pendingTasks = new Map();
    this.waitingForValues = new Map();
    this.completedTasks = new Set();
    this.runningTasks = new Set();
    // TODO: validate whatever possible at construction, don't wait until evaluate
  }

  private validateTaskDependencies(): void {
    // Create a set of all task IDs in the workflow
    const taskIds = new Set(this.tasks.map(t => t.id));

    // Ensure all tasks have unique IDs
    if (taskIds.size !== this.tasks.length) {
      throw new Error('Duplicate task IDs detected in workflow');
    }
  }

  private setupTaskDependencies(): void {
    this.pendingTasks.clear();
    this.waitingForValues.clear();

    // Add all tasks to pending tasks map
    for (const task of this.tasks) {
      this.pendingTasks.set(task.id, task);
    }

    // For each task, determine which values it's waiting for
    for (const task of this.tasks) {
      for (const inputMapping of task.inputParameterMappings) {
        const valueId = inputMapping.valueId;

        // Skip if there's a static value defined
        if ('value' in inputMapping && inputMapping.value !== undefined) {
          continue;
        }

        // If this value isn't in the store yet, add task to waiting list
        if (!this.valueStore.has(valueId)) {
          if (!this.waitingForValues.has(valueId)) {
            this.waitingForValues.set(valueId, new Set());
          }
          this.waitingForValues.get(valueId)!.add(task.id);
        }
      }
    }
  }

  private validateInputs(inputs: Value[]): void {
    // Check that we have all required inputs based on input mappings
    if (inputs.length !== this.inputMappings.length) {
      throw new WorkflowValidationError(`Expected ${this.inputMappings.length} inputs but got ${inputs.length}`);
    }

    // Validate that input values match their mappings
    inputs.forEach((input, index) => {
      const mapping = this.inputMappings[index];
      if (!mapping) {
        throw new WorkflowValidationError(`No mapping found for workflow input at index ${index}`);
      }
      if (input.metadata.id !== mapping.valueId) {
        throw new WorkflowValidationError(`No value found for required input ${mapping.valueId}`);
      }
    });

    const providedValueIds = new Set<string>(inputs.map(input => input.metadata.id));

    // Check that all tasks will have their required inputs
    for (const task of this.tasks) {
      for (const inputMapping of task.inputParameterMappings) {
        // Skip validation if this input has a static value defined
        if ('value' in inputMapping && inputMapping.value !== undefined) {
          continue;
        }

        // If this input isn't provided directly as a workflow input
        // then it must be produced by some other task in the workflow
        if (!providedValueIds.has(inputMapping.valueId)) {
          // Check if any task produces this value
          const isProducedBySomeTask = this.tasks.some(otherTask =>
            otherTask.id !== task.id &&
            otherTask.outputParameterMappings.some(out => out.valueId === inputMapping.valueId)
          );

          if (!isProducedBySomeTask) {
            throw new WorkflowValidationError(
              `Task ${task.id} requires input "${inputMapping.valueId}" but it is not provided as a workflow input, not produced by any task, and has no static value`
            );
          }
        }
      }
    }
  }

  detectCycle(): boolean {
    // Build dependency graph based on values
    const graph: Map<string, Set<string>> = new Map();

    // Initialize graph with task IDs
    for (const task of this.tasks) {
      graph.set(task.id, new Set());
    }

    // For each task, find its dependencies based on required input values
    for (const task of this.tasks) {
      const requiredValueIds = new Set(
        task.inputParameterMappings
          .filter(mapping => !('value' in mapping && mapping.value !== undefined))
          .map(mapping => mapping.valueId)
      );

      // For each required value, find tasks that produce it
      for (const valueId of requiredValueIds) {
        for (const otherTask of this.tasks) {
          // TODO: verify why this check is necessary, and if it can be removed/its effect on finding cycles
          if (otherTask.id === task.id) continue;

          // If otherTask produces this value, add it as a dependency
          if (otherTask.outputParameterMappings.some(out => out.valueId === valueId)) {
            graph.get(task.id)!.add(otherTask.id);
          }
        }
      }
    }

    // TODO: check if can be made more efficient
    // Perform cycle detection with DFS
    const visited = new Set<string>();
    const visiting = new Set<string>();

    const dfs = (taskId: string): boolean => {
      if (visited.has(taskId)) return false;
      if (visiting.has(taskId)) return true;

      visiting.add(taskId);
      const dependencies = graph.get(taskId) || new Set();
      for (const depId of dependencies) {
        if (dfs(depId)) return true;
      }
      visiting.delete(taskId);
      visited.add(taskId);
      return false;
    };

    return this.tasks.some(task => dfs(task.id));
  }

  private canTaskStart(task: Task<any, any>): boolean {
    // Check if all required input values are available
    for (const inputMapping of task.inputParameterMappings) {
      // Skip if input has a static value
      if ('value' in inputMapping && inputMapping.value !== undefined) {
        continue;
      }

      // If any required value is missing, task cannot start
      if (!this.valueStore.has(inputMapping.valueId)) {
        return false;
      }
    }

    return true;
  }

  private findReadyTasks(): Task<any, any>[] {
    const readyTasks: Task<any, any>[] = [];

    for (const [taskId, task] of this.pendingTasks.entries()) {
      if (!this.runningTasks.has(taskId) && !this.completedTasks.has(taskId) && this.canTaskStart(task)) {
        readyTasks.push(task);
      }
    }

    return readyTasks;
  }

  private async startTask(
    task: Task<any, any>,
    onTaskCompleted: () => Promise<void>
  ): Promise<void> {
    this.runningTasks.add(task.id);

    try {
      if (this.onTaskStart) {
        await this.onTaskStart(task.id);
      }

      const result = await task.execute(this.valueStore);

      // Add outputs to value store
      result.forEach(value => {
        this.valueStore.set(value.metadata.id, value);
      });

      // Mark task as completed
      this.completedTasks.add(task.id);
      this.runningTasks.delete(task.id);
      this.pendingTasks.delete(task.id);

      if (this.onTaskComplete) {
        await this.onTaskComplete(task.id, result);
      }

      // After task completion, trigger the callback to find and start new ready tasks
      await onTaskCompleted();
    } catch (error) {
      this.runningTasks.delete(task.id);

      if (this.onTaskError) {
        await this.onTaskError(task.id, error as Error);
      }

      const enhancedError = new Error(
        `Task execution failed for task "${task.id}": ${error instanceof Error ? error.message : String(error)}`
      );
      if (error instanceof Error) {
        enhancedError.stack = error.stack;
      }
      throw enhancedError;
    }
  }

  private async findAndStartReadyTasks(): Promise<void> {
    const readyTasks = this.findReadyTasks();

    if (readyTasks.length > 0) {
      // Start all ready tasks in parallel
      await Promise.allSettled(readyTasks.map(task =>
        this.startTask(task, () => this.findAndStartReadyTasks())
      ));
    }
  }

  async evaluate(inputs: Value[]): Promise<Value[]> {
    // Reset workflow state
    this.valueStore.clear();
    this.completedTasks.clear();
    this.runningTasks.clear();

    // Validate input structure and cycle detection
    this.validateInputs(inputs);
    this.validateTaskDependencies();

    if (this.detectCycle()) {
      throw new Error("Cycle detected in task dependencies");
    }

    // Initialize value store with workflow inputs
    inputs.forEach((input, index) => {
      const mapping = this.inputMappings[index];
      if (!mapping) {
        throw new Error(`No mapping found for workflow input at index ${index}`);
      }
      this.valueStore.set(mapping.valueId, {
        metadata: {
          id: mapping.valueId,
          description: mapping.description
        },
        value: input.value
      });
    });

    // Initialize any static values from task input mappings
    for (const task of this.tasks) {
      for (const mapping of task.inputParameterMappings) {
        if ('value' in mapping && mapping.value !== undefined && !this.valueStore.has(mapping.valueId)) {
          this.valueStore.set(mapping.valueId, {
            metadata: {
              id: mapping.valueId,
              description: mapping.description
            },
            value: mapping.value
          });
        }
      }
    }

    // Set up the task dependencies based on values
    this.setupTaskDependencies();

    // Start initial ready tasks
    await this.findAndStartReadyTasks();

    // Wait for all tasks to finish (when there are no more running tasks)
    if (this.runningTasks.size > 0 || this.pendingTasks.size > 0) {
      await new Promise<void>((resolve, reject) => {
        let checkTimeout: NodeJS.Timeout;

        const checkCompletion = () => {
          if (this.runningTasks.size === 0) {
            // Check for pending tasks that haven't been executed
            if (this.pendingTasks.size > 0) {
              const missingTasks = Array.from(this.pendingTasks.keys()).join(', ');
              clearTimeout(checkTimeout);
              reject(new Error(`Workflow could not complete. Tasks were never executed: ${missingTasks}`));
            } else {
              // All tasks have completed successfully
              clearTimeout(checkTimeout);
              resolve();
            }
          } else {
            // Some tasks are still running, check again later
            checkTimeout = setTimeout(checkCompletion, 100);
          }
        };

        // Start checking
        checkTimeout = setTimeout(checkCompletion, 100);
      });
    }

    // Map final outputs using output mappings
    return this.outputMappings.map(mapping => {
      const value = this.valueStore.get(mapping.valueId);
      if (!value) {
        throw new Error(`No value found for workflow output ${mapping.valueId}`);
      }
      return value;
    });
  }
}
