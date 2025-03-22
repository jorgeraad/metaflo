import { z } from "zod";
import TaskRegistry from "../task_registry";
import { TaskType, WorkflowConfig } from "../../../../shared/types";
import { workflowConfigSchema } from "../../workflows/validation/workflow_schema";
import { taskInputSchema } from "../../workflows/validation/reference_schema";

// Schema for workflow task input values
export const workflowTaskInputSchema = z
  .object({
    workflowConfig: taskInputSchema,
    inputs: taskInputSchema,
  })
  .strict();

// Schema for workflow task runtime input values
export const workflowTaskRuntimeInputSchema = z
  .object({
    workflowConfig: workflowConfigSchema,
    inputs: z.record(z.string(), z.any()),
  })
  .strict();

// Schema for workflow task output
export const workflowTaskOutputSchema = z.record(z.string(), z.any());

// Register schemas with the task registry
TaskRegistry.register(TaskType.WORKFLOW, {
  inputSchema: workflowTaskInputSchema,
  runtimeInputSchema: workflowTaskRuntimeInputSchema,
  outputSchema: workflowTaskOutputSchema,
});

// TypeScript types for the schemas
export type WorkflowTaskInput = {
  workflowConfig: WorkflowConfig;
  inputs: Record<string, any>;
};

export type WorkflowTaskOutput = Record<string, any>;
