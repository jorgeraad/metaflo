import { z } from "zod";
import { 
  TaskType, 
  Value, 
  ValueMetadata, 
  ParameterReference, 
  ParameterValue,
  ParameterInput,
  TaskInputs,
  ReturnMapping,
  ArgumentDefinition,
  TaskConfigNew,
  WorkflowConfigNew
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

// Parameter types
export const parameterReferenceSchema = z.object({
  type: z.literal('reference'),
  reference: z.string()
}) as z.ZodType<ParameterReference>;

export const parameterValueSchema = z.object({
  type: z.literal('value'),
  value: z.any()
}) as z.ZodType<ParameterValue>;

export const parameterInputSchema = z.union([
  parameterReferenceSchema,
  parameterValueSchema
]) as z.ZodType<ParameterInput>;

// Reference-based workflow schemas
export const argumentDefinitionSchema = z.object({
  description: z.string()
}) as z.ZodType<ArgumentDefinition>;

export const returnMappingSchema = z.object({
  description: z.string(),
  reference: z.string()
}) as z.ZodType<ReturnMapping>;

// TaskInputs is a record of parameter name to parameter input
export const taskInputsSchema = z.record(
  z.string(),
  parameterInputSchema
) as z.ZodType<TaskInputs>;

// Task config for reference-based workflows
export const taskConfigSchema = z.object({
  id: z.string(),
  type: z.nativeEnum(TaskType),
  inputs: taskInputsSchema
}) as z.ZodType<TaskConfigNew>;

// Workflow config for reference-based workflows
export const workflowConfigSchema = z.object({
  id: z.string(),
  args: z.record(z.string(), argumentDefinitionSchema),
  tasks: z.array(taskConfigSchema),
  returns: z.record(z.string(), returnMappingSchema)
}) as z.ZodType<WorkflowConfigNew>;

// Export the schemas for use in validation
export { 
  valueSchema, 
  valueMetadataSchema
};