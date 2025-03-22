import { z } from "zod";
import { TaskType } from "../../../shared/types";

type TaskSchemas = {
  // Schema for parameter inputs (used for parameter validation)
  inputSchema: z.ZodSchema;

  // Schema for runtime values (used for resolved input validation)
  runtimeInputSchema?: z.ZodSchema;

  // Schema for task outputs
  outputSchema: z.ZodSchema;
};

class TaskRegistry {
  private static schemas: Map<TaskType, TaskSchemas> = new Map();

  static register(taskType: TaskType, schemas: TaskSchemas) {
    this.schemas.set(taskType, schemas);
  }

  static getSchemas(taskType: TaskType): TaskSchemas {
    const schemas = this.schemas.get(taskType);
    if (!schemas) {
      throw new Error(`No schemas found for task type: ${taskType}`);
    }
    return schemas;
  }
}

export default TaskRegistry;
