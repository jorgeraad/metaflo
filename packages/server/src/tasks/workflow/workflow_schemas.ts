import { z } from "zod";
import TaskRegistry from "../task_registry";
import { Value, TaskType, WorkflowConfig } from "../../../../shared/types";
import {
  valueSchema,
  workflowSchema,
  parameterMappingSchema,
  ParameterMapping,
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
    inputs: z.object({
      metadata: z.object({
        id: z.string(),
        description: z.string(),
      }),
      value: z.array(parameterMappingSchema),
    }),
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
  inputs: Value<ParameterMapping[]>;
};

export type WorkflowTaskOutput = {
  outputs: Value[];
};
