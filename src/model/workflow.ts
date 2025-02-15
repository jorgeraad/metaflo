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
    if (this.detectCycle()) {
      throw new Error("Cycle detected in task dependencies!");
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

    // Find tasks with no dependencies first and ensure they have their inputs
    const initialTasks = this.tasks.filter(task => task.dependsOn.length === 0);
    for (const task of initialTasks) {
      // Verify that all required inputs for initial tasks are provided in workflow inputs
      for (const inputMapping of task.inputParameterMappings) {
        if (!this.valueStore.has(inputMapping.valueId)) {
          throw new Error(`Initial task ${task.id} requires input ${inputMapping.valueId} but it was not provided in workflow inputs`);
        }
      }
    }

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
