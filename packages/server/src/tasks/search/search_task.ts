import { Task, TaskContext } from "../task";
import { SearchClient } from "../../lib/search_client";
import { TaskType, TaskInputs } from "../../../../shared/types";

/**
 * Task for executing search queries with reference-based parameters
 */
export class SearchTask extends Task<Record<string, any>, Record<string, any>> {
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
  async run(inputs: Record<string, any>): Promise<Record<string, any>> {
    // Extract required parameters
    const query = inputs.query;
    if (!query || typeof query !== 'string') {
      throw new Error(`Search task requires a query parameter of type string`);
    }
    
    // Extract optional parameters
    const limit = inputs.limit || 5;
    const options = inputs.options || {};
    
    try {
      // Execute the search query
      const results = await this.searchClient.search(query, limit);
      
      // Return standardized output format
      return {
        results: results,
        metadata: {
          query,
          limit,
          count: results.length,
          options
        }
      };
    } catch (error) {
      throw new Error(`Search failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}