import { ExecutionServiceNew } from "./execution_service_new";
import { TaskFactoryNew } from "../tasks/task_factory_new";
import { EventBus } from "../events";
import { Event, EventType } from "../events/types";
import { TaskType } from "../../../shared/types";
import { AiClient, AiModelType, LlmMessage } from "../lib/ai_clients/ai_client";
import { SearchClient } from "../lib/search_client";
import { WorkflowConfigNew } from "../../../shared/types_new";

// Mock classes for testing
class MockAiClient extends AiClient {
  constructor() {
    super(AiModelType.OPENAI_GPT_4O);
    this.chat = [];
  }
  
  async getCompletion(message: LlmMessage): Promise<string> {
    return `Mock response for: ${message.content}`;
  }
}

class MockSearchClient extends SearchClient {
  async search(query: string, limit: number = 5): Promise<any[]> {
    return Array(limit).fill(null).map((_, i) => ({
      id: `result-${i + 1}`,
      title: `Search result ${i + 1} for "${query}"`,
      snippet: `This is the snippet for result ${i + 1}`,
      url: `https://example.com/result-${i + 1}`
    }));
  }
}

class MockEventBus implements EventBus {
  public events: Event[] = [];
  private handlers = new Map<EventType, ((event: Event) => Promise<void>)[]>();
  
  async emit(event: Event): Promise<void> {
    this.events.push(event);
    const handlers = this.handlers.get(event.type) || [];
    await Promise.all(handlers.map(handler => handler(event)));
  }
  
  on<T extends Event>(eventType: EventType, handler: (event: T) => Promise<void>): void {
    if (!this.handlers.has(eventType)) {
      this.handlers.set(eventType, []);
    }
    this.handlers.get(eventType)!.push(handler as (event: Event) => Promise<void>);
  }
  
  off<T extends Event>(eventType: EventType, handler: (event: T) => Promise<void>): boolean {
    if (!this.handlers.has(eventType)) {
      return false;
    }
    
    const handlers = this.handlers.get(eventType)!;
    const index = handlers.indexOf(handler as (event: Event) => Promise<void>);
    
    if (index === -1) {
      return false;
    }
    
    handlers.splice(index, 1);
    return true;
  }
  
  getRegisteredEventTypes(): EventType[] {
    return Array.from(this.handlers.keys());
  }
}

describe("ExecutionServiceNew", () => {
  let executionService: ExecutionServiceNew;
  let taskFactory: TaskFactoryNew;
  let mockEventBus: EventBus;
  let mockAiClient: AiClient;
  let mockSearchClient: SearchClient;
  
  beforeEach(() => {
    mockAiClient = new MockAiClient();
    mockSearchClient = new MockSearchClient();
    mockEventBus = new MockEventBus();
    
    taskFactory = new TaskFactoryNew(
      mockEventBus,
      mockAiClient,
      mockSearchClient
    );
    
    executionService = new ExecutionServiceNew(
      mockEventBus,
      taskFactory
    );
  });
  
  describe("executeWorkflow", () => {
    it("should execute a simple workflow", async () => {
      // Create a simple workflow config
      const workflowConfig: WorkflowConfigNew = {
        id: "simple-workflow",
        args: {
          query: { description: "Input query" }
        },
        tasks: [
          {
            id: "search",
            type: TaskType.SEARCH,
            inputs: {
              query: { type: "reference", reference: "args.query" },
              limit: { type: "value", value: 3 }
            }
          },
          {
            id: "summarize",
            type: TaskType.LLM,
            inputs: {
              content: { type: "reference", reference: "tasks.search.results" },
              mainQuery: { type: "value", value: "Summarize these search results:" }
            }
          }
        ],
        returns: {
          summary: { 
            description: "Summary of search results", 
            reference: "tasks.summarize.generatedContent" 
          }
        }
      };
      
      // Execute the workflow
      const result = await executionService.executeWorkflow(workflowConfig, {
        query: "test query"
      });
      
      // Verify results
      expect(result).toHaveProperty("summary");
      expect(result.summary).toContain("Mock response for:");
      expect(result.summary).toContain("Summarize these search results:");
      
      // Verify events
      const startedEvents = (mockEventBus as MockEventBus).events.filter(
        e => e.type === EventType.TASK_STARTED
      );
      const completedEvents = (mockEventBus as MockEventBus).events.filter(
        e => e.type === EventType.TASK_COMPLETED
      );
      
      expect(startedEvents.length).toBe(3); // workflow + 2 tasks
      expect(completedEvents.length).toBe(3); // workflow + 2 tasks
    });
    
    it("should handle task failures", async () => {
      // Create a workflow with a non-existent task type to cause a failure
      const workflowConfig: WorkflowConfigNew = {
        id: "failing-workflow",
        args: {},
        tasks: [
          {
            id: "loop-task", // Loop task is not implemented
            type: TaskType.LOOP,
            inputs: {}
          }
        ],
        returns: {}
      };
      
      // Execute the workflow and expect failure
      await expect(executionService.executeWorkflow(workflowConfig)).rejects.toThrow();
      
      // Verify failure events
      const failedEvents = (mockEventBus as MockEventBus).events.filter(
        e => e.type === EventType.TASK_FAILED
      );
      
      expect(failedEvents.length).toBeGreaterThan(0);
    });
    
    it("should pass workflow inputs to tasks", async () => {
      // Create a simple workflow that uses input args
      const workflowConfig: WorkflowConfigNew = {
        id: "input-workflow",
        args: {
          userQuery: { description: "User query" },
          limit: { description: "Result limit" }
        },
        tasks: [
          {
            id: "search",
            type: TaskType.SEARCH,
            inputs: {
              query: { type: "reference", reference: "args.userQuery" },
              limit: { type: "reference", reference: "args.limit" }
            }
          }
        ],
        returns: {
          results: { 
            description: "Search results", 
            reference: "tasks.search.results" 
          }
        }
      };
      
      // Execute with specific inputs
      const result = await executionService.executeWorkflow(workflowConfig, {
        userQuery: "custom query",
        limit: 2
      });
      
      // Verify results reflect the inputs
      expect(result).toHaveProperty("results");
      expect(result.results).toHaveLength(2); // Should use the limit input
      expect(result.results[0].title).toContain("custom query");
    });
    
    it("should execute tasks in dependency order", async () => {
      // Create workflow with multiple levels of dependencies
      const workflowConfig: WorkflowConfigNew = {
        id: "dependency-workflow",
        args: {
          initialPrompt: { description: "Initial prompt" }
        },
        tasks: [
          {
            id: "first",
            type: TaskType.LLM,
            inputs: {
              mainQuery: { type: "reference", reference: "args.initialPrompt" }
            }
          },
          {
            id: "second",
            type: TaskType.LLM,
            inputs: {
              content: { type: "reference", reference: "tasks.first.generatedContent" }
            }
          },
          {
            id: "third",
            type: TaskType.LLM,
            inputs: {
              content: { type: "reference", reference: "tasks.second.generatedContent" }
            }
          }
        ],
        returns: {
          result: { 
            description: "Final result", 
            reference: "tasks.third.generatedContent" 
          }
        }
      };
      
      // Execute the workflow
      await executionService.executeWorkflow(workflowConfig, {
        initialPrompt: "Start here"
      });
      
      // Get the task started events in order
      const startedEvents = (mockEventBus as MockEventBus).events
        .filter(e => e.type === EventType.TASK_STARTED && 'taskId' in e);
      
      // Extract task IDs in the order they were started
      // First is the workflow itself, then tasks should execute in dependency order
      const executionOrder = startedEvents.map((e: any) => e.taskId);
      
      // Find the indexes of each task (skipping the workflow itself)
      const firstIndex = executionOrder.findIndex(id => id === "first");
      const secondIndex = executionOrder.findIndex(id => id === "second");
      const thirdIndex = executionOrder.findIndex(id => id === "third");
      
      // Verify execution order follows dependencies
      expect(firstIndex).toBeLessThan(secondIndex);
      expect(secondIndex).toBeLessThan(thirdIndex);
    });
  });
});