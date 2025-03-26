import { z } from "zod";
import { Value, TaskType } from "../../../../shared/types";
import {
  llmTaskInputSchema,
  llmTaskOutputSchema,
  LlmTaskInput,
  LlmTaskOutput,
} from "../../tasks/llm/llm_schemas";
import {
  searchTaskInputSchema,
  searchTaskOutputSchema,
  SearchTaskInput,
  SearchTaskOutput,
} from "../../tasks/search/search_schemas";
import {
  loopTaskInputSchema,
  loopTaskOutputSchema,
  LoopTaskInput,
  LoopTaskOutput,
} from "../../tasks/loop/loop_schemas";
import {
  workflowTaskInputSchema,
  workflowTaskOutputSchema,
  WorkflowTaskInput,
  WorkflowTaskOutput,
} from "../../tasks/workflow/workflow_schemas";
import {
  forEachTaskInputSchema,
  forEachTaskOutputSchema,
  ForEachTaskInput,
  ForEachTaskOutput,
} from "../../tasks/for_each/for_each_schemas";

// ---------- Base Value Type Schemas ----------
export const valueTypes = {
  string: z.string(),
  number: z.number(),
  boolean: z.boolean(),
  object: z.record(z.any()),
  array: z.array(z.any()),
  stringArray: z.array(z.string()),
  numberArray: z.array(z.number()),
};

// Export task types
export type {
  LlmTaskInput,
  LlmTaskOutput,
  SearchTaskInput,
  SearchTaskOutput,
  LoopTaskInput,
  LoopTaskOutput,
  WorkflowTaskInput,
  WorkflowTaskOutput,
  ForEachTaskInput,
  ForEachTaskOutput,
};

// ---------- Input Validation Functions ----------
export function validateLlmTaskInput(
  input: unknown
): asserts input is LlmTaskInput {
  llmTaskInputSchema.parse(input);
}

export function validateSearchTaskInput(
  input: unknown
): asserts input is SearchTaskInput {
  searchTaskInputSchema.parse(input);
}

export function validateLoopTaskInput(
  input: unknown
): asserts input is LoopTaskInput {
  loopTaskInputSchema.parse(input);
}

export function validateWorkflowTaskInput(
  input: unknown
): asserts input is WorkflowTaskInput {
  workflowTaskInputSchema.parse(input);
}

export function validateForEachTaskInput(
  input: unknown
): asserts input is ForEachTaskInput {
  forEachTaskInputSchema.parse(input);
}

// ---------- Union Type for All Task Inputs/Outputs ----------

export type TaskInput =
  | LlmTaskInput
  | SearchTaskInput
  | LoopTaskInput
  | WorkflowTaskInput
  | ForEachTaskInput;

export const taskOutputSchema = z.union([
  llmTaskOutputSchema,
  searchTaskOutputSchema,
  loopTaskOutputSchema,
  workflowTaskOutputSchema,
  forEachTaskOutputSchema,
]);

export type TaskOutput = z.infer<typeof taskOutputSchema>;

// ---------- Task Schema Mapping ----------
export const taskSchemaMap = {
  [TaskType.LLM]: {
    inputSchema: llmTaskInputSchema,
    outputSchema: llmTaskOutputSchema,
    validate: validateLlmTaskInput,
  },
  [TaskType.SEARCH]: {
    inputSchema: searchTaskInputSchema,
    outputSchema: searchTaskOutputSchema,
    validate: validateSearchTaskInput,
  },
  [TaskType.LOOP]: {
    inputSchema: loopTaskInputSchema,
    outputSchema: loopTaskOutputSchema,
    validate: validateLoopTaskInput,
  },
  [TaskType.WORKFLOW]: {
    inputSchema: workflowTaskInputSchema,
    outputSchema: workflowTaskOutputSchema,
    validate: validateWorkflowTaskInput,
  },
  [TaskType.FOR_EACH]: {
    inputSchema: forEachTaskInputSchema,
    outputSchema: forEachTaskOutputSchema,
    validate: validateForEachTaskInput,
  },
} as const;

export function getTaskValidator(taskType: TaskType): (input: unknown) => void {
  const validator = taskSchemaMap[taskType]?.validate;
  if (!validator) {
    throw new Error(`No validator found for task type: ${taskType}`);
  }
  return validator;
}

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
      // If no specific schema for this parameter, try a simpler approach
      // This is a fallback that might not validate as strictly
      inputSchema.parse(partialInput);
    }
  } catch (error) {
    throw new Error(
      `Static input validation failed for parameter "${parameterName}": ${error instanceof Error ? error.message : String(error)}`
    );
  }
}
