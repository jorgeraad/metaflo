import { ExecutionService, generateUUID } from "./execution_service";
import { TaskFactory } from "../tasks/task_factory";
import { EventBus } from "../events";
import { Event, EventType } from "../events/types";
import { WorkflowValidator } from "../workflows/validation/workflow_validator";

// Mock classes for testing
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

// Mock db is now directly in the jest.mock call below

// Mock for db
jest.mock("../db/database", () => ({
  db: {
    getWorkflow: jest.fn().mockImplementation((id) => {
      if (id === "test-workflow-new") {
        return Promise.resolve({
          id: "test-workflow-new",
          name: "Test Workflow New",
          description: "Test workflow with reference-based parameters",
          workflow: JSON.stringify({
            workflowConfig: {
              id: "test-workflow-new",
              args: {
                query: {
                  description: "Search query"
                }
              },
              tasks: [
                {
                  id: "test-task",
                  type: "LLM",
                  inputs: {
                    mainQuery: {
                      type: "value",
                      value: "Test query"
                    },
                    content: {
                      type: "reference",
                      reference: "args.query"
                    }
                  }
                }
              ],
              returns: {
                result: {
                  description: "Search result",
                  reference: "tasks.test-task.generatedContent"
                }
              }
            }
          }),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      } else {
        return Promise.resolve({
          id: "test-workflow",
          name: "Test Workflow",
          description: "Test workflow for unit testing",
          workflow: JSON.stringify({
            workflowConfig: {
              inputs: [
                {
                  valueId: "query",
                  parameterName: "query",
                  description: "Search query",
                  value: undefined
                }
              ],
              outputs: [
                {
                  valueId: "result",
                  parameterName: "result",
                  description: "Search result",
                  value: undefined
                }
              ],
              tasks: [
                {
                  id: "test-task",
                  type: "LLM",
                  inputs: [
                    {
                      valueId: "query",
                      parameterName: "query",
                      description: "Search query",
                      value: undefined
                    }
                  ],
                  outputs: [
                    {
                      valueId: "result",
                      parameterName: "result",
                      description: "Search result",
                      value: undefined
                    }
                  ]
                }
              ]
            }
          }),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      }
    }),
    getTaskRun: jest.fn().mockResolvedValue({
      id: "test-task-run",
      taskId: "test-task",
      status: "RUNNING"
    }),
    updateTaskRun: jest.fn().mockResolvedValue(true)
  }
}));

// Mock the generateUUID function to return a predictable value
jest.mock('./execution_service', () => {
  const originalModule = jest.requireActual('./execution_service');
  return {
    ...originalModule,
    generateUUID: jest.fn(() => '12345678-1234-1234-1234-123456789012')
  };
});

// Mock task factory
const mockTaskFactory = {
  createTask: jest.fn().mockImplementation(() => ({
    id: "test-task",
    inputs: {
      query: {
        type: 'reference',
        reference: 'args.query'
      }
    },
    context: {
      taskRunId: "test-task-run-id",
      parentTaskRunId: "12345678-1234-1234-1234-123456789012",
      rootTaskRunId: "12345678-1234-1234-1234-123456789012"
    },
    getTaskType: () => "LLM",
    execute: jest.fn().mockResolvedValue({
      result: "This is a test result"
    })
  }))
};

describe("ExecutionService", () => {
  let executionService: ExecutionService;
  let mockEventBus: MockEventBus;
  
  beforeEach(() => {
    mockEventBus = new MockEventBus();
    executionService = new ExecutionService(
      mockTaskFactory as unknown as TaskFactory,
      mockEventBus,
      new WorkflowValidator()
    );
  });
  
  afterEach(() => {
    jest.clearAllMocks();
  });
  
  describe("executeWorkflow", () => {
    it("should start workflow execution and return a workflow run id", async () => {
      const workflowId = "test-workflow";
      const inputs = [{
        valueId: "query",
        parameterName: "query",
        description: "Search query",
        value: "test query"
      }];
      
      const result = await executionService.executeWorkflow(workflowId, inputs);
      
      // Should return the workflow run id
      expect(result).toBe("12345678-1234-1234-1234-123456789012");
      
      // Should retrieve the workflow from the database
      const { db } = require("../db/database");
      expect(db.getWorkflow).toHaveBeenCalledWith(workflowId);
      
      // Should emit a task started event
      const startEvents = mockEventBus.events.filter(e => e.type === EventType.TASK_STARTED);
      expect(startEvents.length).toBeGreaterThan(0);
    });
    
    it("should execute a workflow using the new reference system", async () => {
      const workflowId = "test-workflow-new";
      const inputs = { query: "test query" };
      
      const result = await executionService.executeWorkflow(workflowId, inputs);
      
      // Should return the workflow run id
      expect(result).toBe("12345678-1234-1234-1234-123456789012");
      
      // Should retrieve the workflow from the database
      const { db } = require("../db/database");
      expect(db.getWorkflow).toHaveBeenCalledWith(workflowId);
      
      // Should emit a task started event
      const startEvents = mockEventBus.events.filter(e => e.type === EventType.TASK_STARTED);
      expect(startEvents.length).toBeGreaterThan(0);
    });
    
    it("should throw an error if the workflow is not found", async () => {
      const { db } = require("../db/database");
      db.getWorkflow.mockResolvedValueOnce(null);
      
      await expect(executionService.executeWorkflow("non-existent-workflow"))
        .rejects.toThrow("Workflow with id non-existent-workflow not found");
    });
  });
});