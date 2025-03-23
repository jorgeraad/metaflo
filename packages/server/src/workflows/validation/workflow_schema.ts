import { z } from "zod";
import {
  TaskType,
  Value,
  ValueMetadata,
  TaskInputs,
  ReturnMapping,
  ArgumentDefinition,
  TaskConfig,
  WorkflowConfig,
} from "../../../../shared/types";

// Value type schemas for reference-based parameters
const valueMetadataSchema: z.ZodType<ValueMetadata> = z
  .object({
    id: z.string(),
    description: z.string(),
  })
  .strict();

const valueSchema = z
  .object({
    metadata: valueMetadataSchema,
    value: z.any(),
  })
  .strict() as z.ZodType<Value>;

// Reference-based workflow schemas
export const argumentDefinitionSchema = z.object({
  description: z.string(),
}) as z.ZodType<ArgumentDefinition>;

export const returnMappingSchema = z.object({
  description: z.string(),
  reference: z.string(),
}) as z.ZodType<ReturnMapping>;

// TaskInputs is a record of parameter name to parameter input
export const taskInputsSchema = z.record(
  z.string(),
  z.union([z.string(), z.any()])
) as z.ZodType<TaskInputs>;

// Task config for reference-based workflows
export const taskConfigSchema = z.object({
  id: z.string(),
  type: z.nativeEnum(TaskType),
  inputs: taskInputsSchema,
}) as z.ZodType<TaskConfig>;

// Workflow config for reference-based workflows
export const workflowConfigSchema = z.object({
  id: z.string(),
  args: z.record(z.string(), argumentDefinitionSchema),
  tasks: z.array(taskConfigSchema),
  returns: z.record(z.string(), returnMappingSchema),
}) as z.ZodType<WorkflowConfig>;

// Export the schemas for use in validation
export { valueSchema, valueMetadataSchema };
