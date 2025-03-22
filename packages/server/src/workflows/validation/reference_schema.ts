import { z } from "zod";
import { 
  ParameterReference, 
  ParameterValue, 
  ParameterInput,
  ArgumentDefinition,
  TaskInputs,
  ReturnMapping
} from "../../../../shared/types";

/**
 * Schema for parameter references
 */
export const referenceSchema = z.object({
  type: z.literal('reference'),
  reference: z
    .string()
    .regex(/^(args|tasks)\.[a-zA-Z0-9_]+(\.[a-zA-Z0-9_]+)*$/, {
      message: "Reference must be in format 'args.name' or 'tasks.taskId.outputName'"
    }),
}).strict();

/**
 * Schema for parameter values
 */
export const parameterValueSchema = z.object({
  type: z.literal('value'),
  value: z.any().optional().refine(val => val !== undefined, {
    message: "Value must be defined"
  }),
}).strict();

/**
 * Schema for parameter inputs (union of reference and value)
 */
export const parameterInputSchema = z.union([
  referenceSchema,
  parameterValueSchema,
]);

/**
 * Schema for workflow argument definitions
 */
export const argDefinitionSchema = z.object({
  description: z.string(),
}).strict();

/**
 * Schema for task inputs (map of parameter name to input)
 */
export const taskInputsSchema = z.record(
  z.string(),
  parameterInputSchema
);

/**
 * Schema for workflow return mappings
 */
export const returnMappingSchema = z.object({
  description: z.string(),
  reference: z
    .string()
    .regex(/^tasks\.[a-zA-Z0-9_]+\.[a-zA-Z0-9_]+(\.[a-zA-Z0-9_]+)*$/, {
      message: "Return reference must be in format 'tasks.taskId.outputName'"
    }),
}).strict();