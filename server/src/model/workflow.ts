import { Task } from '../tasks/task';
import { WorkflowConfig, Value, ParameterMapping } from '../../../shared/types';
import { workflowValidator } from '../validation/workflow_validator';
import { WorkflowFactory } from '../workflow_factory';

export { WorkflowConfig } from '../../../shared/types';

export class WorkflowEngine {
  private valueStore: Map<string, Value>;
  private pendingTasks: Map<string, Task<any, any>>;
  private waitingForValues: Map<string, Set<string>>;
  private completedTasks: Set<string>;
  private runningTasks: Set<string>;

  readonly inputMappings: ParameterMapping[];
  readonly outputMappings: ParameterMapping[];
  readonly tasks: Task<any, any>[];

  public onTaskStart?: (taskId: string) => Promise<void>;
  public onTaskComplete?: (taskId: string, output: any) => Promise<void>;
  public onTaskError?: (taskId: string, error: Error) => Promise<void>;

  constructor(readonly config: WorkflowConfig, private factory: WorkflowFactory) {
    workflowValidator.validateWorkflow(config);

    this.valueStore = new Map();
    this.pendingTasks = new Map();
    this.waitingForValues = new Map();
    this.completedTasks = new Set();
    this.runningTasks = new Set();

    // Store config mappings
    this.inputMappings = config.inputs;
    this.outputMappings = config.outputs;

    // Create task instances from config
    this.tasks = this.createTasksFromConfig(config);
  }

  /**
   * Create task instances from the workflow configuration
   */
  private createTasksFromConfig(config: WorkflowConfig): Task<any, any>[] {
    return config.tasks.map(taskDef => this.factory.createTask(taskDef));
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

    // Use the external validator for input validation
    const taskOutputMap = new Map<string, ParameterMapping[]>();
    this.tasks.forEach(task => {
      taskOutputMap.set(task.id, task.outputParameterMappings);
    });

    workflowValidator.validateWorkflowInputs(
      inputs,
      this.inputMappings,
      taskOutputMap
    );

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
