import { z } from "zod";
import TaskRegistry from "../task_registry";
import { TaskType } from "../../../../shared/types";
import { 
  parameterInputSchema,
  parameterReferenceSchema, 
  parameterValueSchema 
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

// Output schema
export const llmTaskOutputSchema = z
  .object({
    generatedContent: z.string(),
    metadata: z.object({
      model: z.string().optional(),
      prompt: z.string(),
    }).optional(),
  });

// Register schemas
TaskRegistry.register(TaskType.LLM, {
  inputSchema: llmTaskInputSchema,
  outputSchema: llmTaskOutputSchema,
});

// Export type definitions after schemas are defined
export type LlmTaskInput = z.infer<typeof llmTaskInputSchema>;
export type LlmTaskOutput = z.infer<typeof llmTaskOutputSchema>;