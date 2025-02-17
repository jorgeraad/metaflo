import { Value, ParameterMapping, Task } from '../tasks/task';

export class Workflow<TWorkflowInputs extends Value[] = Value[], TWorkflowOutputs extends Value[] = Value[]> {
  private valueStore: Map<string, Value>;

  constructor(
    readonly inputMappings: ParameterMapping[],
    readonly outputMappings: ParameterMapping[],
    readonly tasks: Task<any, any>[]
  ) {
    this.valueStore = new Map();
    this.validateTaskDependencies();
  }

  private validateTaskDependencies(): void {
    // Create a set of all task IDs in the workflow
    const taskIds = new Set(this.tasks.map(t => t.id));

    // Check each task's dependencies exist in the workflow
    for (const task of this.tasks) {
      for (const dep of task.dependsOn) {
        if (!taskIds.has(dep.id)) {
          throw new Error(`Task ${task.id} depends on non-existent task ${dep.id}`);
        }
      }
    }
  }

  private validateInputs(inputs: TWorkflowInputs): void {
    // Check that we have all required inputs based on input mappings
    if (inputs.length !== this.inputMappings.length) {
      throw new Error(`Expected ${this.inputMappings.length} inputs but got ${inputs.length}`);
    }

    // Validate that input values match their mappings
    inputs.forEach((input, index) => {
      const mapping = this.inputMappings[index];
      if (!mapping) {
        throw new Error(`No mapping found for workflow input at index ${index}`);
      }
      if (input.metadata.id !== mapping.valueId) {
        throw new Error(`No value found for required input ${mapping.valueId}`);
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

        // If this input isn't provided directly and isn't produced by a dependency
        // then it's missing
        const isProvidedAsInput = providedValueIds.has(inputMapping.valueId);
        const isProducedByDependency = task.dependsOn.some(dep =>
          dep.outputParameterMappings.some(out => out.valueId === inputMapping.valueId)
        );

        if (!isProvidedAsInput && !isProducedByDependency) {
          throw new Error(
            `Task ${task.id} requires input "${inputMapping.valueId}" but it is not provided as a workflow input, not produced by any dependency, and has no static value`
          );
        }
      }
    }
  }

  detectCycle(): boolean {
    const visited = new Set<string>();
    const visiting = new Set<string>();

    const dfs = (task: Task<any, any>): boolean => {
      if (visited.has(task.id)) return false;
      if (visiting.has(task.id)) return true;

      visiting.add(task.id);
      for (const dep of task.dependsOn) {
        if (dfs(dep)) return true;
      }
      visiting.delete(task.id);
      visited.add(task.id);
      return false;
    };

    return this.tasks.some(task => dfs(task));
  }

  async evaluate(inputs: TWorkflowInputs): Promise<TWorkflowOutputs> {
    // Validate all required inputs are available before starting
    this.validateInputs(inputs);

    if (this.detectCycle()) {
      throw new Error("Cycle detected in task dependencies");
    }

    // Initialize value store with workflow inputs, mapping them to their global IDs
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

    // Also initialize any static values from the task input mappings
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

    // Execute each task, passing the shared value store
    for (const task of this.tasks) {
      try {
        const result = await task.execute(this.valueStore);
        result.forEach(value => {
          this.valueStore.set(value.metadata.id, value);
        });
      } catch (error) {
        // Enhance the error with task context
        const enhancedError = new Error(
          `Task execution failed for task "${task.id}": ${error instanceof Error ? error.message : String(error)}`
        );
        if (error instanceof Error) {
          enhancedError.stack = error.stack;
        }
        throw enhancedError;
      }
    }

    // Map final outputs using output mappings
    return this.outputMappings.map(mapping => {
      const value = this.valueStore.get(mapping.valueId);
      if (!value) {
        throw new Error(`No value found for workflow output ${mapping.valueId}`);
      }
      return value;
    }) as TWorkflowOutputs;
  }
}

export interface Workflow {
  id: string;
  name: string;
  description: string;
  lastRun?: string;
  tasks: Task[];
  createdAt: string;
  updatedAt: string;
}

export interface Task {
  id: string;
  type: TaskType;
  name: string;
  config: Record<string, any>;
  dependsOn: string[];
}

export interface UpdateWorkflowInput {
  name?: string;
  description?: string;
  tasks?: UpdateTaskInput[];
}

export interface UpdateTaskInput {
  id: string;
  type?: TaskType;
  name?: string;
  config?: Record<string, any>;
  dependsOn?: string[];
}

export interface WorkflowRun {
  id: string;
  workflowId: string;
  status: RunStatus;
  startedAt: string;
  completedAt?: string;
  duration?: string;
  tasks: TaskRun[];
}

export interface TaskRun {
  id: string;
  taskId: string;
  status: TaskStatus;
  startedAt?: string;
  completedAt?: string;
  output?: any;
  error?: string;
}

export type TaskType = 'LLM' | 'SEARCH' | 'CUSTOM';
export type RunStatus = 'RUNNING' | 'COMPLETED' | 'FAILED';
export type TaskStatus = 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED';
