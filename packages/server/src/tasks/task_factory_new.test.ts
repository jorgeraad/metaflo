import { TaskFactoryNew } from "./task_factory_new";
import { TaskType } from "../../../shared/types";
import { TaskContext } from "./task";
import { LlmTaskNew } from "./llm/llm_task_new";
import { SearchTaskNew } from "./search/search_task_new";
import { WorkflowTaskNew } from "./workflow/workflow_task_new";
import { AiClient, AiModelType, LlmMessage } from "../lib/ai_clients/ai_client";
import { SearchClient } from "../lib/search_client";
import { EventBus } from "../events";
import { Event, EventType } from "../events/types";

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

describe("TaskFactoryNew", () => {
  let taskFactory: TaskFactoryNew;
  let mockAiClient: AiClient;
  let mockSearchClient: SearchClient;
  let mockEventBus: EventBus;
  let taskContext: TaskContext;
  
  beforeEach(() => {
    mockAiClient = new MockAiClient();
    mockSearchClient = new MockSearchClient();
    mockEventBus = new MockEventBus();
    
    taskFactory = new TaskFactoryNew(
      mockEventBus,
      mockAiClient,
      mockSearchClient
    );
    
    taskContext = {
      rootTaskRunId: "root-123",
      taskRunId: "task-123",
      parentTaskRunId: "parent-123"
    };
  });
  
  describe("createTask", () => {
    it("should create an LLM task", () => {
      const task = taskFactory.createTask(
        {
          id: "llm-task",
          type: TaskType.LLM,
          inputs: {
            mainQuery: { type: "value" as const, value: "Test query" },
            content: { type: "value" as const, value: "Test content" }
          }
        },
        taskContext
      );
      
      expect(task).toBeInstanceOf(LlmTaskNew);
      expect(task.id).toBe("llm-task");
      expect(task.getTaskType()).toBe(TaskType.LLM);
    });
    
    it("should create a Search task", () => {
      const task = taskFactory.createTask(
        {
          id: "search-task",
          type: TaskType.SEARCH,
          inputs: {
            query: { type: "value" as const, value: "Test search" },
            limit: { type: "value" as const, value: 5 }
          }
        },
        taskContext
      );
      
      expect(task).toBeInstanceOf(SearchTaskNew);
      expect(task.id).toBe("search-task");
      expect(task.getTaskType()).toBe(TaskType.SEARCH);
    });
    
    it("should create a Workflow task", () => {
      const task = taskFactory.createTask(
        {
          id: "workflow-task",
          type: TaskType.WORKFLOW,
          inputs: {
            workflowConfig: { 
              type: "value" as const, 
              value: {
                id: "nested-workflow",
                args: {},
                tasks: [],
                returns: {}
              }
            },
            workflowInputs: { type: "value" as const, value: {} }
          }
        },
        taskContext
      );
      
      expect(task).toBeInstanceOf(WorkflowTaskNew);
      expect(task.id).toBe("workflow-task");
      expect(task.getTaskType()).toBe(TaskType.WORKFLOW);
    });
    
    it("should throw error for Loop task (not implemented)", () => {
      expect(() => 
        taskFactory.createTask(
          {
            id: "loop-task",
            type: TaskType.LOOP,
            inputs: {}
          },
          taskContext
        )
      ).toThrow("Loop task not implemented yet");
    });
    
    it("should throw error for unknown task type", () => {
      expect(() => 
        taskFactory.createTask(
          {
            id: "unknown-task",
            type: "UNKNOWN" as TaskType,
            inputs: {}
          },
          taskContext
        )
      ).toThrow("Unknown task type");
    });
  });
  
  describe("createTasks", () => {
    it("should create tasks for all tasks in a workflow", () => {
      const tasks = taskFactory.createTasks(
        {
          id: "test-workflow",
          args: { input: { description: "Input value" } },
          tasks: [
            {
              id: "task1",
              type: TaskType.LLM,
              inputs: { 
                mainQuery: { type: "value" as const, value: "Query 1" } 
              }
            },
            {
              id: "task2",
              type: TaskType.SEARCH,
              inputs: { 
                query: { type: "value" as const, value: "Search query" } 
              }
            }
          ],
          returns: { result: { description: "Result", reference: "tasks.task1.generatedContent" } }
        },
        taskContext
      );
      
      expect(tasks).toHaveLength(2);
      expect(tasks[0]).toBeInstanceOf(LlmTaskNew);
      expect(tasks[1]).toBeInstanceOf(SearchTaskNew);
      expect(tasks[0].id).toBe("task1");
      expect(tasks[1].id).toBe("task2");
      
      // Check task contexts
      expect(tasks[0].context.rootTaskRunId).toBe("root-123");
      expect(tasks[0].context.taskRunId).toBe("task-123_task1");
      expect(tasks[0].context.parentTaskRunId).toBe("task-123");
    });
    
    it("should handle empty tasks array", () => {
      const tasks = taskFactory.createTasks(
        {
          id: "empty-workflow",
          args: {},
          tasks: [],
          returns: {}
        },
        taskContext
      );
      
      expect(tasks).toHaveLength(0);
      expect(tasks).toBeInstanceOf(Array);
    });
  });
});