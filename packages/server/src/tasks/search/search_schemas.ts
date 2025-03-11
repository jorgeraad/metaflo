import { z } from "zod";
import TaskRegistry from "../task_registry";
import { TaskType } from "../../../../shared/types";

export const searchQueryValueSchema = z.object({
  searchQuery: z.string().min(1, { message: "Search query cannot be empty" }),
});

export const searchResultValueSchema = z.array(
  z.object({
    url: z.string().url({ message: "Invalid URL format" }),
    title: z.string(),
    description: z.string(),
    content: z.string(),
  })
);

export const searchTaskInputSchema = z.object({
  searchQuery: z.object({
    metadata: z.object({
      id: z.string(),
      description: z.string(),
    }),
    value: searchQueryValueSchema,
  }),
});

export const searchTaskOutputSchema = z.object({
  searchResults: z.object({
    metadata: z.object({
      id: z.string(),
      description: z.string(),
    }),
    value: searchResultValueSchema,
  }),
});

// Register schemas
TaskRegistry.register(TaskType.SEARCH, {
  inputSchema: searchTaskInputSchema,
  outputSchema: searchTaskOutputSchema,
});

export type SearchTaskInput = z.infer<typeof searchTaskInputSchema>;
export type SearchTaskOutput = z.infer<typeof searchTaskOutputSchema>;
