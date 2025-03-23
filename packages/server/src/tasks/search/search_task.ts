import { Task, TaskContext } from "../task";
import { SearchClient } from "../../lib/search_client";
import { TaskType, TaskInputs } from "../../../../shared/types";
import { SearchTaskInput, SearchTaskOutput } from "./search_schemas";

/**
 * Task for executing search queries with reference-based parameters
 */
export class SearchTask extends Task<SearchTaskInput, SearchTaskOutput> {
  private searchClient: SearchClient;

  /**
   * Creates a new search task instance
   * @param id Unique identifier for the task
   * @param inputs Input parameter mappings
   * @param context Execution context information
   * @param searchClient Optional search client (for testing)
   */
  constructor(
    id: string,
    inputs: TaskInputs,
    context: TaskContext,
    searchClient?: SearchClient
  ) {
    super(id, inputs, context);
    this.searchClient = searchClient || new SearchClient();
  }

  /**
   * Gets the task type
   * @returns Search task type
   */
  getTaskType(): TaskType {
    return TaskType.SEARCH;
  }

  /**
   * Runs the search task with resolved inputs
   * @param inputs Object containing resolved input values
   * @returns Promise resolving to task outputs
   */
  async run(inputs: SearchTaskInput): Promise<SearchTaskOutput> {
    // Extract required parameters
    const query = inputs.searchQuery;

    if (!query || typeof query !== "string") {
      throw new Error(
        `Search task requires a searchQuery parameter of type string`
      );
    }

    // Extract optional parameters
    const limit = inputs.limit || 5;

    try {
      // Execute the search query
      const results = await this.searchClient.search(query, limit);

      // Return standardized output format
      return {
        searchResults: results,
        metadata: {
          query,
          limit,
          resultCount: results.length,
        },
      };
    } catch (error) {
      throw new Error(
        `Search failed: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }
}
