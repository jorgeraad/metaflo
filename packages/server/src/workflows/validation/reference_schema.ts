import { z } from "zod";
import {
  ArgumentDefinition,
  TaskInputs,
  ReturnMapping,
} from "../../../../shared/types";
import { isReference } from "../../utils/reference_resolver";

/**
 * Schema for string-based task inputs (could be a direct value or a reference)
 */
export const taskInputSchema = z.preprocess(
  (val) => {
    // Validate that the input is a string or a literal value
    return val;
  },
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(z.any()),
    z.record(z.any()),
  ])
);

/**
 * Schema for workflow argument definitions
 */
export const argDefinitionSchema = z
  .object({
    description: z.string(),
  })
  .strict();

/**
 * Schema for task inputs (map of parameter name to input)
 */
export const taskInputsSchema = z.record(z.string(), taskInputSchema);

/**
 * Schema for workflow return mappings
 */
export const returnMappingSchema = z
  .object({
    description: z.string(),
    reference: z.string().refine((val) => isReference(val), {
      message:
        "Return reference must start with $ (e.g., $tasks.taskId.outputName)",
    }),
  })
  .strict();
