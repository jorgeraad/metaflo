import { z } from "zod";
import TaskRegistry from "../task_registry";
import { TaskType } from "../../../../shared/types";

export const loopConditionValueSchema = z.object({
  condition: z.boolean(),
});

export const loopTaskInputSchema = z
  .object({
    condition: z.object({
      metadata: z.object({
        id: z.string(),
        description: z.string(),
      }),
      value: loopConditionValueSchema,
    }),
  })
  .catchall(z.any());

export const loopTaskOutputSchema = z
  .object({
    result: z.object({
      metadata: z.object({
        id: z.string(),
        description: z.string(),
      }),
      value: z.any(),
    }),
  })
  .catchall(z.any());

// Register schemas
TaskRegistry.register(TaskType.LOOP, {
  inputSchema: loopTaskInputSchema,
  outputSchema: loopTaskOutputSchema,
});

export type LoopTaskInput = z.infer<typeof loopTaskInputSchema>;
export type LoopTaskOutput = z.infer<typeof loopTaskOutputSchema>;
