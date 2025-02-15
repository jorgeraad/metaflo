import { ValueMetadata, Value, Task } from '../tasks/task';
export class Workflow {
  constructor(
    inputMetdata: ValueMetadata[],
    outputMetdata: ValueMetadata[],
    readonly tasks: Task[]
  ) { }

  detectCycle(): boolean {
    const visited = new Set<string>();
    const visiting = new Set<string>();

    const dfs = (task: Task): boolean => {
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

  async evaluate(): Promise<Map<string, Value[]>> {
    if (this.detectCycle()) {
      throw new Error("Cycle detected in task dependencies!");
    }

    const results = new Map<string, Value[]>();
    await Promise.all(
      this.tasks.map(async (task) => {
        results.set(task.id, await task.execute());
      })
    );

    return results;
  }
}
