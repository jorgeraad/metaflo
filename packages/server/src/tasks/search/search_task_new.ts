import { TaskType, TaskInputs } from "../../../../shared/types";
import { TaskBase } from "../task_new";
import { TaskContext } from "../task";
import { ExecutionContext } from "../../utils/reference_resolver";
import { SearchClient } from "../../lib/search_client";

/**
 * Task for executing search operations with reference-based parameters
 */
export class SearchTaskNew extends TaskBase {
  private searchClient: SearchClient;
  
  /**
   * Creates a new search task instance
   * @param id Unique identifier for the task
   * @param inputs Input parameter mappings
   * @param context Execution context information
   * @param searchClient Optional search client instance (for testing)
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
   * @returns SEARCH task type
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
    
    // Perform search operation
    const results = await this.searchClient.search(query, limit);
    
    // Return standardized output format
    return {
      results,
      metadata: {
        query,
        limit,
        count: results.length,
        options
      }
    };
  }
  
  /**
   * Executes the search task using the execution context for reference resolution
   * @param context Execution context containing args and task outputs
   * @returns Promise resolving to task outputs
   */
  async execute(context: ExecutionContext): Promise<Record<string, any>> {
    // Resolve input references
    const taskInputs = await this.resolveInputs(context);
    
    // Execute task
    try {
      return await this.run(taskInputs);
    } catch (error) {
      throw new Error(
        `Task execution failed for ${String(this.getTaskType())} task ${this.id}: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }
  }
}