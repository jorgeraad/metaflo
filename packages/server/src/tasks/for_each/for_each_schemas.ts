import { z } from "zod";
import TaskRegistry from "../task_registry";
import { TaskType } from "../../../../shared/types";
import { taskInputSchema } from "../../workflows/validation/reference_schema";

/**
 * Schema for FOR_EACH task inputs
 */
export const forEachTaskInputSchema = z.object({
  items: taskInputSchema.describe("Array of items to iterate over"),
  workflowConfig: taskInputSchema.describe(
    "Workflow configuration to run for each item"
  ),
  inputs: taskInputSchema.describe("Input mappings for the sub-workflow"),
});

/**
 * Schema for FOR_EACH task runtime inputs (after reference resolution)
 */
export const forEachTaskRuntimeInputSchema = z.object({
  items: z.array(z.any()).describe("Array of items to iterate over"),
  workflowConfig: z
    .any()
    .describe("Workflow configuration to run for each item"),
  inputs: z.record(z.any()).describe("Input mappings for the sub-workflow"),
});

/**
 * Schema for FOR_EACH task outputs
 */
export const forEachTaskOutputSchema = z.object({
  results: z.array(z.any()).describe("Array of results from each iteration"),
  metadata: z.object({
    itemCount: z.number().describe("Number of items processed"),
    successCount: z.number().describe("Number of successful iterations"),
    errorCount: z.number().describe("Number of failed iterations"),
  }),
});

// Register schemas
TaskRegistry.register(TaskType.FOR_EACH, {
  inputSchema: forEachTaskInputSchema,
  runtimeInputSchema: forEachTaskRuntimeInputSchema,
  outputSchema: forEachTaskOutputSchema,
});

// Export type definitions
export type ForEachTaskInput = {
  items: any[];
  workflowConfig: any;
  inputs: Record<string, any>;
};

export type ForEachTaskOutput = z.infer<typeof forEachTaskOutputSchema>;
