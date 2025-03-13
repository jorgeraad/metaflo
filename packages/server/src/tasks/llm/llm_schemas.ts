import { z } from "zod";
import TaskRegistry from "../task_registry";
import { Value, ValueMetadata, TaskType } from "../../../../shared/types";
import { valueSchema } from "../../workflows/validation/workflow_schema";

// Basic value schemas
export const llmQueryValueSchema = z
  .string()
  .min(1, { message: "Query cannot be empty" });

// Input/Output schemas using the value schema
export const llmTaskInputSchema = z
  .object({
    mainQuery: valueSchema,
  })
  .catchall(z.any())
  .strict();

export const llmTaskOutputSchema = z
  .object({
    generatedContent: valueSchema,
  })
  .strict();

// Register schemas
TaskRegistry.register(TaskType.LLM, {
  inputSchema: llmTaskInputSchema,
  outputSchema: llmTaskOutputSchema,
});

export type LlmTaskInput = z.infer<typeof llmTaskInputSchema>;
export type LlmTaskOutput = z.infer<typeof llmTaskOutputSchema>;
