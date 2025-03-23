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
  ArgumentDefinition
} from "../../../../shared/types";

// Value type schemas that match the TypeScript interfaces exactly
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

export const valueIdSchema = z.string().regex(/^[a-z][a-z0-9-]*[a-z0-9]$/, {
  message:
    "valueId must start with a lowercase letter and contain only lowercase letters, numbers, and hyphens",
});

const parameterMappingSchema = z.object({
  valueId: valueIdSchema,
  parameterName: z.string(),
  description: z.string(),
  value: z.any(),
});

// Task Schema
const taskSchema = z.object({
  id: z.string(),
  type: z.nativeEnum(TaskType),
  inputs: z.array(parameterMappingSchema),
  outputs: z.array(parameterMappingSchema),
});

// Main Workflow Schema
export const workflowSchema = z
  .object({
    id: z.string(), // Add id field to match actual usage in tests
    inputs: z.array(parameterMappingSchema),
    outputs: z.array(parameterMappingSchema),
    tasks: z.array(taskSchema),
  })
  .strict(); // Equivalent to additionalProperties: false in JSON Schema

// Export types generated from the schema
export type ParameterMapping = z.infer<typeof parameterMappingSchema>;
export type Task = z.infer<typeof taskSchema>;
export type Workflow = z.infer<typeof workflowSchema>;

// Export the schemas for reuse
// New parameter schemas for reference-based workflow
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

// New reference-based workflow schemas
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
export const taskConfigNewSchema = z.object({
  id: z.string(),
  type: z.nativeEnum(TaskType),
  inputs: taskInputsSchema
});

// Workflow config for reference-based workflows
export const workflowConfigNewSchema = z.object({
  id: z.string(),
  args: z.record(z.string(), argumentDefinitionSchema),
  tasks: z.array(taskConfigNewSchema),
  returns: z.record(z.string(), returnMappingSchema)
});

export { 
  parameterMappingSchema, 
  taskSchema, 
  valueSchema, 
  valueMetadataSchema,
  argumentDefinitionSchema,
  returnMappingSchema,
  taskInputsSchema,
  taskConfigNewSchema,
  workflowConfigNewSchema
};
