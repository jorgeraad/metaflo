import { Value, ParameterMapping, Task } from '../tasks/task';
import { WorkflowConfig } from '../../../shared/types';
import { WorkflowValidationError } from '../errors';

export { WorkflowConfig } from '../../../shared/types';

export class WorkflowEngine {
  private valueStore: Map<string, Value>;
  public onTaskStart?: (taskId: string) => Promise<void>;
  public onTaskComplete?: (taskId: string, output: any) => Promise<void>;
  public onTaskError?: (taskId: string, error: Error) => Promise<void>;

  constructor(
    readonly inputMappings: ParameterMapping[],
    readonly outputMappings: ParameterMapping[],
    readonly tasks: Task<any, any>[]
  ) {
    this.valueStore = new Map();
    this.validateTaskDependencies();
    this.validateUniqueValueIds();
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

  // Validate valueIds to prevent duplicates across all possible sources
  private validateUniqueValueIds(): void {
    // Track all value IDs and their sources for detailed error reporting
    const valueIdSources = new Map<string, { type: string, location: string }>();

    // Check workflow inputs
    for (const inputMapping of this.inputMappings) {
      this.checkValueIdUniqueness(inputMapping.valueId, 'workflow input', valueIdSources);
    }

    // Check all tasks for both static input values and outputs
    for (const task of this.tasks) {
      // Check task inputs with static values
      for (const inputMapping of task.inputParameterMappings) {
        // Only consider inputs with static values as these create new value IDs
        if ('value' in inputMapping && inputMapping.value !== undefined) {
          this.checkValueIdUniqueness(inputMapping.valueId, `static input in task "${task.id}"`, valueIdSources);
        }
      }

      // Check task outputs
      for (const outputMapping of task.outputParameterMappings) {
        this.checkValueIdUniqueness(outputMapping.valueId, `output from task "${task.id}"`, valueIdSources);
      }
    }
  }

  // Helper method to check value ID uniqueness and track sources
  private checkValueIdUniqueness(valueId: string, source: string, valueIdSources: Map<string, { type: string, location: string }>): void {
    if (valueIdSources.has(valueId)) {
      const existingSource = valueIdSources.get(valueId);
      throw new WorkflowValidationError(
        `Duplicate valueId "${valueId}" detected. It's already defined as ${existingSource?.type} in ${existingSource?.location}, and is being redefined as ${source}.`
      );
    }

    const sourceType = source.includes('input') ? 'input' : 'output';
    valueIdSources.set(valueId, { type: sourceType, location: source });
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

        // If this input isn't provided directly and isn't produced by a dependency
        // then it's missing
        const isProvidedAsInput = providedValueIds.has(inputMapping.valueId);
        const isProducedByDependency = task.dependsOn.some(dep =>
          dep.outputParameterMappings.some(out => out.valueId === inputMapping.valueId)
        );

        if (!isProvidedAsInput && !isProducedByDependency) {
          throw new WorkflowValidationError(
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

  async evaluate(inputs: Value[]): Promise<Value[]> {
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
        // Notify task start
        if (this.onTaskStart) {
          await this.onTaskStart(task.id);
        }

        const result = await task.execute(this.valueStore);
        result.forEach(value => {
          this.valueStore.set(value.metadata.id, value);
        });

        // Notify task completion
        if (this.onTaskComplete) {
          await this.onTaskComplete(task.id, result);
        }
      } catch (error) {
        // Notify task error
        if (this.onTaskError) {
          await this.onTaskError(task.id, error as Error);
        }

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
    });
  }
}
