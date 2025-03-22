import { SearchTaskNew } from "./search_task_new";
import { TaskType } from "../../../../shared/types";
import { ExecutionContext } from "../../utils/reference_resolver";
import { SearchClient } from "../../lib/search_client";

// Mock search client for testing
class MockSearchClient extends SearchClient {
  async search(query: string, limit: number = 5): Promise<any[]> {
    return Array(limit).fill(null).map((_, i) => ({
      id: `result-${i + 1}`,
      title: `Search result ${i + 1} for "${query}"`,
      snippet: `This is the snippet for result ${i + 1} matching "${query}"`,
      url: `https://example.com/result-${i + 1}`
    }));
  }
}

describe("SearchTaskNew", () => {
  let task: SearchTaskNew;
  let mockSearchClient: SearchClient;
  
  beforeEach(() => {
    mockSearchClient = new MockSearchClient();
    
    // Create task with reference-based inputs
    task = new SearchTaskNew(
      "test-search-task",
      {
        query: { type: "reference" as const, reference: "args.searchQuery" },
        limit: { type: "value" as const, value: 3 },
        options: { type: "value" as const, value: { filter: "recent" } }
      },
      {
        rootTaskRunId: "root-123",
        taskRunId: "task-123",
        parentTaskRunId: "parent-123"
      },
      mockSearchClient
    );
  });
  
  it("should have the correct task type", () => {
    expect(task.getTaskType()).toBe(TaskType.SEARCH);
  });
  
  describe("run", () => {
    it("should perform search and return results", async () => {
      const result = await task.run({
        query: "test query",
        limit: 3,
        options: { filter: "recent" }
      });
      
      expect(result).toHaveProperty("results");
      expect(result).toHaveProperty("metadata");
      expect(result.results).toHaveLength(3);
      expect(result.results[0].title).toContain("test query");
      expect(result.metadata.query).toBe("test query");
      expect(result.metadata.limit).toBe(3);
      expect(result.metadata.count).toBe(3);
    });
    
    it("should use default limit when not provided", async () => {
      const result = await task.run({
        query: "test query"
      });
      
      expect(result.results).toHaveLength(5);
      expect(result.metadata.limit).toBe(5);
    });
    
    it("should throw error when query is not provided", async () => {
      await expect(task.run({})).rejects.toThrow();
      await expect(task.run({ limit: 3 })).rejects.toThrow();
    });
    
    it("should throw error when query is not a string", async () => {
      await expect(task.run({ query: 123 })).rejects.toThrow();
      await expect(task.run({ query: {} })).rejects.toThrow();
    });
  });
  
  describe("execute", () => {
    it("should resolve references and execute the task", async () => {
      // Setup execution context with reference values
      const context: ExecutionContext = {
        args: {
          searchQuery: "referenced query"
        },
        taskOutputs: new Map()
      };
      
      // Execute task with context
      const result = await task.execute(context);
      
      // Verify results
      expect(result.results).toHaveLength(3); // Using the value input limit of 3
      expect(result.results[0].title).toContain("referenced query");
      expect(result.metadata.query).toBe("referenced query");
    });
    
    it("should throw error when references cannot be resolved", async () => {
      // Setup execution context with missing references
      const context: ExecutionContext = {
        args: {},
        taskOutputs: new Map()
      };
      
      // Attempt to execute task
      await expect(task.execute(context)).rejects.toThrow();
    });
  });
});