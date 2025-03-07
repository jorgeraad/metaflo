import { z } from "zod";
import TaskRegistry from "../task_registry";
import { TaskType } from "../../../../shared/types";
import { workflowSchema, valueSchema, valueMetadataSchema } from "../../validation/workflow_schema";
import { loopReferenceSchema } from "./loop_reference_schemas";

// Configure Zod to include received values in error messages
z.setErrorMap((issue, ctx) => {
  const message = ctx.defaultError;
  return {
    message: `${message} (received: ${JSON.stringify(ctx.data)})`,
  };
});

export const loopConditionValueSchema = z.object({
  condition: z.boolean(),
});

export const loopTaskInputSchema = z
  .object({
    condition: z.object({
      metadata: valueMetadataSchema,
      value: loopConditionValueSchema,
    }),
    maxIterations: z.object({
      metadata: valueMetadataSchema,
      value: z.coerce.number().positive(),
      // value: z.number().positive().or(z.string().transform(val => Number(val))),
    }),
    workflow: z.object({
      metadata: valueMetadataSchema,
      value: workflowSchema,
    }),
    initialInput: z.object({
      metadata: valueMetadataSchema,
      value: z.any(),
    }),

  })
  .catchall(z.any());

export const loopTaskOutputSchema = z
  .object({
    finalLoopResult: z.object({
      metadata: valueMetadataSchema,
      value: z.array(valueSchema),
    }),
    allLoopResults: z.object({
      metadata: valueMetadataSchema,
      value: z.array(z.array(valueSchema)),
    }),
  })
  .catchall(z.any());

// Loop reference schemas
export {
  loopReferenceSchema,
  parseLoopReference,
  validateLoopReference
} from "./loop_reference_schemas";

// Register schemas
TaskRegistry.register(TaskType.LOOP, {
  inputSchema: loopTaskInputSchema,
  outputSchema: loopTaskOutputSchema,
});

export type LoopTaskInput = z.infer<typeof loopTaskInputSchema>;
export type LoopTaskOutput = z.infer<typeof loopTaskOutputSchema>;
