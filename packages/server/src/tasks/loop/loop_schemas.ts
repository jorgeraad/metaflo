import { z } from "zod";
import TaskRegistry from "../task_registry";
import { TaskType } from "../../../../shared/types";
import {
  parameterInputSchema,
  valueMetadataSchema,
} from "../../workflows/validation/workflow_schema";

// Configure Zod to include received values in error messages
z.setErrorMap((issue, ctx) => {
  const message = ctx.defaultError;
  return {
    message: `${message} (received: ${JSON.stringify(ctx.data)})`,
  };
});

// Input schemas using the reference-based parameters
export const loopTaskInputSchema = z.object({
  // Items to iterate over (optional)
  items: parameterInputSchema.optional(),

  // Initial state for the loop
  initialState: parameterInputSchema.optional(),

  // Condition for continuing the loop (optional)
  condition: parameterInputSchema.optional(),

  // Maximum number of iterations
  maxIterations: parameterInputSchema.optional(),

  // Function or task to run on each iteration
  iteratee: parameterInputSchema,
});

// Runtime input schema for resolved values
export const loopTaskRuntimeInputSchema = z.object({
  // Items to iterate over (optional)
  items: z.array(z.any()).optional(),

  // Initial state for the loop
  initialState: z.record(z.string(), z.any()).optional(),

  // Condition for continuing the loop (optional)
  condition: z.string().optional(),

  // Maximum number of iterations
  maxIterations: z.number().optional().default(10),

  // Function or task to run on each iteration
  iteratee: z.record(z.string(), z.any()),
});

// Output schema
export const loopTaskOutputSchema = z.object({
  // Final result from the last iteration
  result: z.any(),

  // All results from each iteration
  allResults: z.array(z.any()),

  // Number of iterations completed
  iterations: z.number(),

  // Final state of the loop
  state: z.record(z.any()),
});

// Loop reference schemas
export {
  loopReferenceSchema,
  parseLoopReference,
  validateLoopReference,
} from "./loop_reference_schemas";

// Register schemas
TaskRegistry.register(TaskType.LOOP, {
  inputSchema: loopTaskInputSchema,
  runtimeInputSchema: loopTaskRuntimeInputSchema,
  outputSchema: loopTaskOutputSchema,
});

// Export type definitions after schemas are defined
export type LoopTaskInput = {
  items?: any[];
  initialState?: Record<string, any>;
  condition?: string;
  maxIterations?: number;
  iteratee: Record<string, any>;
};

export type LoopTaskOutput = z.infer<typeof loopTaskOutputSchema>;
