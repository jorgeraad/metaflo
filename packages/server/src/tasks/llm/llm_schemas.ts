import { z } from "zod";
import TaskRegistry from "../task_registry";
import { TaskType } from "../../../../shared/types";
import {
  parameterInputSchema,
  parameterReferenceSchema,
  parameterValueSchema,
} from "../../workflows/validation/workflow_schema";

// Type definitions will be defined after the schemas

// Input schemas using the reference-based parameters
export const llmTaskInputSchema = z
  .object({
    // Main query or instruction for the LLM
    mainQuery: parameterInputSchema.optional(),

    // Content to process
    content: parameterInputSchema.optional(),

    // Optional model parameters
    options: parameterInputSchema.optional(),
  })
  .refine(
    (data) => data.mainQuery !== undefined || data.content !== undefined,
    {
      message: "At least one of mainQuery or content must be provided",
    }
  );

// Runtime input schema for resolved values
export const llmTaskRuntimeInputSchema = z
  .object({
    // Main query or instruction for the LLM
    mainQuery: z.string().optional(),

    // Content to process - can be a string or structured data
    content: z.union([z.string(), z.record(z.string(), z.any())]).optional(),

    // Optional model parameters
    options: z.record(z.string(), z.any()).optional(),
  })
  .refine(
    (data) => data.mainQuery !== undefined || data.content !== undefined,
    {
      message: "At least one of mainQuery or content must be provided",
    }
  );

// Output schema
export const llmTaskOutputSchema = z.object({
  generatedContent: z.string(),
  metadata: z
    .object({
      model: z.string().optional(),
      prompt: z.string(),
    })
    .optional(),
});

// Register schemas
TaskRegistry.register(TaskType.LLM, {
  inputSchema: llmTaskInputSchema,
  runtimeInputSchema: llmTaskRuntimeInputSchema,
  outputSchema: llmTaskOutputSchema,
});

// Export type definitions after schemas are defined
export type LlmTaskInput = {
  mainQuery?: string;
  content?: string | Record<string, any>;
  options?: Record<string, any>;
};

export type LlmTaskOutput = z.infer<typeof llmTaskOutputSchema>;
