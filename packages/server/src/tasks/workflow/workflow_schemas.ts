import { z } from "zod";
import TaskRegistry from "../task_registry";
import { 
  TaskType, 
  ParameterInput, 
  WorkflowConfigNew 
} from "../../../../shared/types";
import {
  valueSchema,
  workflowConfigSchema,
  parameterInputSchema
} from "../../workflows/validation/workflow_schema";

// Schema for workflow task input values using reference-based parameters
export const workflowTaskInputSchema = z.object({
  workflowConfig: parameterInputSchema,
  inputs: parameterInputSchema
}).strict();

// Schema for workflow task output
export const workflowTaskOutputSchema = z.record(z.string(), z.any());

// Register schemas with the task registry
TaskRegistry.register(TaskType.WORKFLOW, {
  inputSchema: workflowTaskInputSchema,
  outputSchema: workflowTaskOutputSchema,
});

// TypeScript types for the schemas
export type WorkflowTaskInput = {
  workflowConfig: ParameterInput;
  inputs: ParameterInput;
};

export type WorkflowTaskOutput = Record<string, any>;
