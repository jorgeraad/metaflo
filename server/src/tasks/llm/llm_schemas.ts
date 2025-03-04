import { z } from "zod";
import TaskRegistry from "../task_registry";
import { Value, ValueMetadata, TaskType } from "../../../../shared/types";

// Basic value schemas
export const llmQueryValueSchema = z.string().min(1, { message: "Query cannot be empty" });

// Value type schemas that match the TypeScript interfaces exactly
const valueMetadataSchema: z.ZodType<ValueMetadata> = z.object({
  id: z.string(),
  description: z.string(),
}).strict();

const valueSchema = z.object({
  metadata: valueMetadataSchema,
  value: z.any(),
}).strict() as z.ZodType<Value>;

// Input/Output schemas using the value schema
export const llmTaskInputSchema = z.object({
  mainQuery: valueSchema,
}).catchall(z.any()).strict();

export const llmTaskOutputSchema = z.object({
  generatedContent: valueSchema,
}).strict();

// Register schemas
TaskRegistry.register(TaskType.LLM, {
  inputSchema: llmTaskInputSchema,
  outputSchema: llmTaskOutputSchema,
});

export type LlmTaskInput = z.infer<typeof llmTaskInputSchema>;
export type LlmTaskOutput = z.infer<typeof llmTaskOutputSchema>;
