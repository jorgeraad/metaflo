import { z } from "zod";
import { valueIdSchema } from "../../validation/workflow_schema";

const taskIdSchema = valueIdSchema;
const outputIdSchema = valueIdSchema;

// ----- Iteration Specifier Types -----
export type NumericIndex = { type: 'numeric'; index: number };
export type CurrentIteration = { type: 'current' };
export type RelativeIteration = { type: 'relative'; offset: number };
export type AllIterations = { type: 'all' };
export type RangeIteration = { type: 'range'; start: string; end: string };

export type IterationSpecifier =
    | NumericIndex
    | CurrentIteration
    | RelativeIteration
    | AllIterations
    | RangeIteration;

// Metadata field type
export type MetadataField = 'index' | 'history';

// Reference Types
export type BasicReference = {
    type: 'basic';
    taskId: string;
    iterationSpecifier: IterationSpecifier;
    outputId: string;
};

export type MetadataReference = {
    type: 'metadata';
    taskId: string;
    field: MetadataField;
};

export type NestedLoopReference = {
    type: 'nested';
    outerTaskId: string;
    outerIterationSpecifier: IterationSpecifier;
    innerTaskId: string;
    innerIterationSpecifier: IterationSpecifier;
    outputId: string;
};

export type MultipleReferences = {
    type: 'multiple';
    references: LoopReference[];
};

export type LoopReference =
    | BasicReference
    | MetadataReference
    | NestedLoopReference
    | MultipleReferences;

// ----- Parse Functions -----

/**
 * Parse a loop reference string into a structured object
 */
export function parseLoopReference(reference: string): LoopReference {
    // Multiple references (comma-separated)
    if (reference.includes(',')) {
        const parts = reference.split(',');
        return {
            type: 'multiple',
            references: parts.map(part => parseLoopReference(part))
        };
    }

    const parts = reference.split('.');

    // Metadata reference pattern
    if (parts.length === 4 && parts[1] === '$current' && parts[2] === '$metadata') {
        return {
            type: 'metadata',
            taskId: parts[0],
            field: parts[3] as MetadataField
        };
    }

    // Nested loop reference pattern
    if (parts.length === 5) {
        return {
            type: 'nested',
            outerTaskId: parts[0],
            outerIterationSpecifier: parseIterationSpecifier(parts[1]),
            innerTaskId: parts[2],
            innerIterationSpecifier: parseIterationSpecifier(parts[3]),
            outputId: parts[4]
        };
    }

    // Basic reference pattern
    if (parts.length === 3) {
        const iterSpec = parseIterationSpecifier(parts[1]);
        return {
            type: 'basic',
            taskId: parts[0],
            iterationSpecifier: iterSpec,
            outputId: parts[2]
        };
    }

    throw new Error(`Invalid loop reference format: ${reference}`);
}

/**
 * Parse an iteration specifier string
 */
function parseIterationSpecifier(specifier: string): IterationSpecifier {
    // Range of iterations (check this first since it might contain patterns that match other cases)
    if (specifier.includes(':')) {
        const [start, end] = specifier.split(':');
        return {
            type: 'range',
            start,
            end
        };
    }

    // Numeric index
    if (/^\d+$/.test(specifier)) {
        return {
            type: 'numeric',
            index: parseInt(specifier, 10)
        };
    }

    // Current iteration
    if (specifier === '$current') {
        return { type: 'current' };
    }

    // Relative iteration
    if (specifier.startsWith('$current-')) {
        const offset = parseInt(specifier.replace('$current-', ''), 10);
        return {
            type: 'relative',
            offset
        };
    }

    // All iterations
    if (specifier === '$all') {
        return { type: 'all' };
    }

    throw new Error(`Invalid iteration specifier: ${specifier}`);
}

/**
 * Validate a loop reference string
 */
export function validateLoopReference(reference: string): boolean {
    try {
        const parsed = parseLoopReference(reference);
        return true;
    } catch (error) {
        return false;
    }
}

// ---- Individual Iteration Specifier Schemas ----
const numericIndexSchema = z.object({
    type: z.literal('numeric'),
    index: z.number()
});

const currentIterationSchema = z.object({
    type: z.literal('current')
});

const relativeIterationSchema = z.object({
    type: z.literal('relative'),
    offset: z.number()
});

const allIterationsSchema = z.object({
    type: z.literal('all')
});

const rangeIterationSchema = z.object({
    type: z.literal('range'),
    start: z.string(),
    end: z.string()
});

// ---- Combined Iteration Specifier Schema ----
const iterationSpecifierSchema = z.union([
    numericIndexSchema,
    currentIterationSchema,
    relativeIterationSchema,
    allIterationsSchema,
    rangeIterationSchema
]);

// Metadata field schema
const metadataFieldSchema = z.enum(['index', 'history']);

// ---- Reference Schemas ----

// Basic reference schema
const basicReferenceSchema = z.object({
    type: z.literal('basic'),
    taskId: taskIdSchema,
    iterationSpecifier: iterationSpecifierSchema,
    outputId: outputIdSchema
});

// Metadata reference schema
const metadataReferenceSchema = z.object({
    type: z.literal('metadata'),
    taskId: taskIdSchema,
    field: metadataFieldSchema
});

// Nested reference schema  
const nestedLoopReferenceSchema = z.object({
    type: z.literal('nested'),
    outerTaskId: taskIdSchema,
    outerIterationSpecifier: iterationSpecifierSchema,
    innerTaskId: taskIdSchema,
    innerIterationSpecifier: iterationSpecifierSchema,
    outputId: outputIdSchema
});

// Forward reference for circular dependency
let loopReferenceSchema: z.ZodType<LoopReference>;

// Handle circular reference with z.lazy
const multipleReferencesSchema = z.lazy(() =>
    z.object({
        type: z.literal('multiple'),
        references: z.array(loopReferenceSchema)
    })
);

// Combined reference schema
loopReferenceSchema = z.union([
    basicReferenceSchema,
    metadataReferenceSchema,
    nestedLoopReferenceSchema,
    multipleReferencesSchema
]) as z.ZodType<LoopReference>;

// Export all schemas
export {
    iterationSpecifierSchema,
    metadataFieldSchema,
    basicReferenceSchema,
    metadataReferenceSchema,
    nestedLoopReferenceSchema,
    multipleReferencesSchema,
    loopReferenceSchema
};
