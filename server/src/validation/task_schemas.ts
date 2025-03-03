import { z } from "zod";
import {
  parameterMappingSchema,
  loopRefSchema,
  loopRefsSchema,
  loopMetadataSchema,
} from "./workflow_schema";
import { Value } from "../../../shared/types";

// ---------- Base Value Type Schemas ----------

/**
 * Common value schemas that can be reused across different task types
 */
export const valueTypes = {
  string: z.string(),
  number: z.number(),
  boolean: z.boolean(),
  object: z.record(z.any()),
  array: z.array(z.any()),
  stringArray: z.array(z.string()),
  numberArray: z.array(z.number()),
};

// ---------- LLM Task Schemas ----------

/**
 * Schema for LLM query value objects
 */
export const llmQueryValueSchema = z
  .string()
  .min(1, { message: "Query cannot be empty" });

export type LlmQueryValue = z.infer<typeof llmQueryValueSchema>;

/**
 * Schema for LLM task input parameters
 */
export const llmTaskInputSchema = z
  .object({
    mainQuery: z.object({
      metadata: z.object({
        id: z.string(),
        description: z.string(),
      }),
      value: llmQueryValueSchema,
    }),
    // Allow additional context inputs - these are dynamic
  })
  .catchall(z.any());

export type LlmTaskInput = z.infer<typeof llmTaskInputSchema>;

/**
 * Schema for LLM task output parameters
 */
export const llmTaskOutputSchema = z.object({
  generatedContent: z.object({
    metadata: z.object({
      id: z.string(),
      description: z.string(),
    }),
    value: z.any(),
  }),
});

export type LlmTaskOutput = z.infer<typeof llmTaskOutputSchema>;

// ---------- Search Task Schemas ----------

/**
 * Schema for Search query value objects
 */
export const searchQueryValueSchema = z.object({
  searchQuery: z.string().min(1, { message: "Search query cannot be empty" }),
});

export type SearchQueryValue = z.infer<typeof searchQueryValueSchema>;

/**
 * Schema for Search result value objects
 */
export const searchResultValueSchema = z.array(
  z.object({
    url: z.string().url({ message: "Invalid URL format" }),
    title: z.string(),
    description: z.string(),
    content: z.string(),
  })
);

export type SearchResultValue = z.infer<typeof searchResultValueSchema>;

/**
 * Schema for Search task input parameters
 */
export const searchTaskInputSchema = z.object({
  searchQuery: z.object({
    metadata: z.object({
      id: z.string(),
      description: z.string(),
    }),
    value: searchQueryValueSchema,
  }),
});

export type SearchTaskInput = z.infer<typeof searchTaskInputSchema>;

/**
 * Schema for Search task output parameters
 */
export const searchTaskOutputSchema = z.object({
  searchResults: z.object({
    metadata: z.object({
      id: z.string(),
      description: z.string(),
    }),
    value: searchResultValueSchema,
  }),
});

export type SearchTaskOutput = z.infer<typeof searchTaskOutputSchema>;

// ---------- Loop Task Schemas ----------

/**
 * Schema for Loop condition value objects
 */
export const loopConditionValueSchema = z.object({
  condition: z.boolean(),
});

export type LoopConditionValue = z.infer<typeof loopConditionValueSchema>;

/**
 * Schema for Loop task input parameters
 */
export const loopTaskInputSchema = z
  .object({
    condition: z.object({
      metadata: z.object({
        id: z.string(),
        description: z.string(),
      }),
      value: loopConditionValueSchema,
    }),
  })
  .catchall(z.any()); // Allow additional inputs for inner task

export type LoopTaskInput = z.infer<typeof loopTaskInputSchema>;

/**
 * Schema for Loop task output parameters
 */
export const loopTaskOutputSchema = z
  .object({
    result: z.object({
      metadata: z.object({
        id: z.string(),
        description: z.string(),
      }),
      value: z.any(),
    }),
  })
  .catchall(z.any()); // Allow additional outputs from inner task

export type LoopTaskOutput = z.infer<typeof loopTaskOutputSchema>;

// ---------- Input Validation Functions ----------

/**
 * Validates LLM task inputs against the schema
 */
export function validateLlmTaskInput(
  input: unknown
): asserts input is LlmTaskInput {
  llmTaskInputSchema.parse(input);
}

/**
 * Validates Search task inputs against the schema
 */
export function validateSearchTaskInput(
  input: unknown
): asserts input is SearchTaskInput {
  searchTaskInputSchema.parse(input);
}

/**
 * Validates Loop task inputs against the schema
 */
export function validateLoopTaskInput(
  input: unknown
): asserts input is LoopTaskInput {
  loopTaskInputSchema.parse(input);
}

// ---------- Union Type for All Task Inputs/Outputs ----------

/**
 * Union type for all possible task inputs
 */
export const taskInputSchema = z.union([
  llmTaskInputSchema,
  searchTaskInputSchema,
  loopTaskInputSchema,
]);

export type TaskInput = z.infer<typeof taskInputSchema>;

/**
 * Union type for all possible task outputs
 */
export const taskOutputSchema = z.union([
  llmTaskOutputSchema,
  searchTaskOutputSchema,
  loopTaskOutputSchema,
]);

export type TaskOutput = z.infer<typeof taskOutputSchema>;

// ---------- Task Schema Mapping ----------

/**
 * Maps task types to their input/output schemas
 */
export const taskSchemaMap = {
  LLM: {
    inputSchema: llmTaskInputSchema,
    outputSchema: llmTaskOutputSchema,
    validate: validateLlmTaskInput,
  },
  SEARCH: {
    inputSchema: searchTaskInputSchema,
    outputSchema: searchTaskOutputSchema,
    validate: validateSearchTaskInput,
  },
  LOOP: {
    inputSchema: loopTaskInputSchema,
    outputSchema: loopTaskOutputSchema,
    validate: validateLoopTaskInput,
  },
};

/**
 * Gets the appropriate validation function for a given task type
 */
export function getTaskValidator(taskType: string): (input: unknown) => void {
  const validator =
    taskSchemaMap[taskType as keyof typeof taskSchemaMap]?.validate;
  if (!validator) {
    throw new Error(`No validator found for task type: ${taskType}`);
  }
  return validator;
}

export type TaskType = keyof typeof taskSchemaMap;

export function validateStaticTaskInput(
  taskType: TaskType,
  parameterName: string,
  value: Value
): void {
  const schemas = taskSchemaMap[taskType];
  if (!schemas) {
    throw new Error(`No schemas found for task type: ${taskType}`);
  }

  const { inputSchema } = schemas;

  // Create a partial input object with just this parameter
  const partialInput = {
    [parameterName]: value,
  };

  try {
    // Use shape to get the underlying object schema
    const shape = (inputSchema as any).shape;
    if (shape && shape[parameterName]) {
      shape[parameterName].parse(value);
    } else {
      // If no specific schema for this parameter, use the whole schema
      inputSchema.partial().parse(partialInput);
    }
  } catch (error) {
    throw new Error(
      `Static input validation failed for parameter "${parameterName}": ${
        error instanceof Error ? error.message : String(error)
      }`
    );
  }
}
