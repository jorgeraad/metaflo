import { z } from 'zod';
import { TaskType, Value, ValueMetadata } from '../../../shared/types';

// Value type schemas that match the TypeScript interfaces exactly
const valueMetadataSchema: z.ZodType<ValueMetadata> = z.object({
    id: z.string(),
    description: z.string(),
}).strict();

const valueSchema = z.object({
    metadata: valueMetadataSchema,
    value: z.any(),
}).strict() as z.ZodType<Value>;

// Parameter Mapping Schema
const loopRefSchema = z.object({
    loopRef: z.string().regex(/^(?:[a-zA-Z0-9-_]+)(?:\.[a-zA-Z0-9-_]+)*(?:\.(?:\d+|\$all|\$current[+-]?\d*|\$last))(?:\.[a-zA-Z0-9-_]+(?:\.(?:\d+|\$all|\$current[+-]?\d*|\$last))?)*\.[a-zA-Z0-9-_]+$/, {
        message: 'Invalid loop reference format'
    })
});

const loopRefsSchema = z.object({
    loopRefs: z.string()
});

const loopMetadataSchema = z.object({
    loopMetadata: z.string().regex(/^[a-zA-Z0-9-_]+\.\$[a-zA-Z]+$/, {
        message: 'Invalid loop metadata format'
    })
});

const parameterMappingSchema = z.object({
    valueId: z.string().regex(/^[a-z][a-z0-9-]*[a-z0-9]$/, {
        message: 'valueId must start with a lowercase letter and contain only lowercase letters, numbers, and hyphens'
    }),
    parameterName: z.string(),
    description: z.string(),
    value: z.any()
});

// Task Schema
const taskSchema = z.object({
    id: z.string(),
    type: z.nativeEnum(TaskType),
    inputs: z.array(parameterMappingSchema),
    outputs: z.array(parameterMappingSchema)
});

// Main Workflow Schema
export const workflowSchema = z.object({
    id: z.string(),
    inputs: z.array(parameterMappingSchema),
    outputs: z.array(parameterMappingSchema),
    tasks: z.array(taskSchema)
}).strict(); // Equivalent to additionalProperties: false in JSON Schema

// Export types generated from the schema
export type ParameterMapping = z.infer<typeof parameterMappingSchema>;
export type Task = z.infer<typeof taskSchema>;
export type Workflow = z.infer<typeof workflowSchema>;
export type LoopRef = z.infer<typeof loopRefSchema>;
export type LoopRefs = z.infer<typeof loopRefsSchema>;
export type LoopMetadata = z.infer<typeof loopMetadataSchema>;

// Export the schemas for reuse
export {
    parameterMappingSchema,
    taskSchema,
    loopRefSchema,
    loopRefsSchema,
    loopMetadataSchema,
    valueSchema,
    valueMetadataSchema
};