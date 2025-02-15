import { Value, ParameterMapping, Task } from '../tasks/task';

export class Workflow<TWorkflowInputs extends Value[] = Value[], TWorkflowOutputs extends Value[] = Value[]> {
  private valueStore: Map<string, Value>;

  constructor(
    readonly inputMappings: ParameterMapping[],
    readonly outputMappings: ParameterMapping[],
    readonly tasks: Task<any, any>[]
  ) {
    this.valueStore = new Map();
  }

  private validateInputs(inputs: TWorkflowInputs): void {
    // Check that we have all required inputs based on input mappings
    if (inputs.length !== this.inputMappings.length) {
      throw new Error(`Expected ${this.inputMappings.length} inputs but got ${inputs.length}`);
    }

    const providedValueIds = new Set<string>();

    // First, collect all provided input value IDs
    inputs.forEach((input, index) => {
      const mapping = this.inputMappings[index];
      if (!mapping) {
        throw new Error(`No mapping found for workflow input at index ${index}`);
      }
      providedValueIds.add(mapping.valueId);
    });

    // Then check that all tasks will have their required inputs
    for (const task of this.tasks) {
      for (const inputMapping of task.inputParameterMappings) {
        // If this input isn't provided directly and isn't produced by a dependency
        // then it's missing
        const isProvidedAsInput = providedValueIds.has(inputMapping.valueId);
        const isProducedByDependency = task.dependsOn.some(dep =>
          dep.outputParameterMappings.some(out => out.valueId === inputMapping.valueId)
        );

        if (!isProvidedAsInput && !isProducedByDependency) {
          throw new Error(
            `Task ${task.id} requires input "${inputMapping.valueId}" but it is not provided as a workflow input and not produced by any dependency`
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

    // Execute each task, passing the shared value store
    for (const task of this.tasks) {
      const result = await task.execute(this.valueStore);
      result.forEach(value => {
        this.valueStore.set(value.metadata.id, value);
      });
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
