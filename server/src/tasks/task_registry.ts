import { z } from "zod";

type TaskSchemas = {
  inputSchema: z.ZodSchema;
  outputSchema: z.ZodSchema;
};

class TaskRegistry {
  private static schemas: Map<string, TaskSchemas> = new Map();

  static register(taskType: string, schemas: TaskSchemas) {
    this.schemas.set(taskType, schemas);
  }

  static getSchemas(taskType: string): TaskSchemas {
    const schemas = this.schemas.get(taskType);
    if (!schemas) {
      throw new Error(`No schemas found for task type: ${taskType}`);
    }
    return schemas;
  }
}

export default TaskRegistry;
