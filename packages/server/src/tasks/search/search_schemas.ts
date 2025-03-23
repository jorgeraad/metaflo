import { z } from "zod";
import TaskRegistry from "../task_registry";
import { TaskType } from "../../../../shared/types";
import { parameterInputSchema } from "../../workflows/validation/workflow_schema";

// Search result data structure
export const searchResultValueSchema = z.array(
  z.object({
    url: z.string().url({ message: "Invalid URL format" }),
    title: z.string(),
    description: z.string(),
    content: z.string().optional(),
  })
);

// Input schemas using the reference-based parameters
export const searchTaskInputSchema = z.object({
  // Required query parameter
  searchQuery: parameterInputSchema,

  // Optional limit parameter
  limit: parameterInputSchema.optional(),
});

// Runtime input schema for resolved values
export const searchTaskRuntimeInputSchema = z.object({
  // Required query parameter
  searchQuery: z.string(),

  // Optional limit parameter
  limit: z.number().optional().default(5),
});

// Output schema
export const searchTaskOutputSchema = z.object({
  // Search results array
  searchResults: searchResultValueSchema,

  // Metadata about the search
  metadata: z.object({
    query: z.string(),
    limit: z.number(),
    resultCount: z.number(),
  }),
});

// Register schemas
TaskRegistry.register(TaskType.SEARCH, {
  inputSchema: searchTaskInputSchema,
  runtimeInputSchema: searchTaskRuntimeInputSchema,
  outputSchema: searchTaskOutputSchema,
});

// Export type definitions after schemas are defined
export type SearchTaskInput = {
  searchQuery: string;
  limit?: number;
};

export type SearchTaskOutput = z.infer<typeof searchTaskOutputSchema>;
