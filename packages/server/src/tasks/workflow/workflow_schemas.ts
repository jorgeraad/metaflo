import { z } from "zod";
import TaskRegistry from "../task_registry";
import { Value, TaskType, WorkflowConfig } from "../../../../shared/types";
import {
  valueSchema,
  workflowSchema,
} from "../../workflows/validation/workflow_schema";

// Schema for workflow configuration input
export const workflowConfigSchema = workflowSchema;

// Schema for workflow task input values
export const workflowTaskInputSchema = z
  .object({
    workflowConfig: z.object({
      metadata: z.object({
        id: z.string(),
        description: z.string(),
      }),
      value: workflowSchema,
    }),
    inputs: z.array(valueSchema).optional().default([]),
  })
  .strict();

// Schema for workflow task output
export const workflowTaskOutputSchema = z
  .object({
    outputs: z.array(valueSchema),
  })
  .strict();

// Register schemas with the task registry
TaskRegistry.register(TaskType.WORKFLOW, {
  inputSchema: workflowTaskInputSchema,
  outputSchema: workflowTaskOutputSchema,
});

// TypeScript types for the schemas
export type WorkflowTaskInput = {
  workflowConfig: Value<WorkflowConfig>;
  inputs: Value[];
};

export type WorkflowTaskOutput = {
  outputs: Value[];
};

// Function to validate the input values
export function validateWorkflowTaskInput(input: unknown): void {
  try {
    // First validate against the schema to ensure it's a WorkflowTaskInput
    const validatedInput = workflowTaskInputSchema.parse(
      input
    ) as WorkflowTaskInput;

    // Then validate that the workflow config is a valid workflow
    if (validatedInput.workflowConfig?.value) {
      workflowConfigSchema.parse(validatedInput.workflowConfig.value);
    }
  } catch (error) {
    throw new Error(`Invalid workflow configuration: ${error}`);
  }
}
