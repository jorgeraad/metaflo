import { WorkflowTaskNew, TaskFactoryLike } from "./workflow_task_new";
import { TaskBase } from "../task_new";
import { TaskContext } from "../task";
import { TaskType, TaskStatus } from "../../../../shared/types";
import { ExecutionContext } from "../../utils/reference_resolver";
import { WorkflowConfigNew } from "../../../../shared/types_new";
import { EventBus } from "../../events";
import { Event, EventType } from "../../events/types";

// Mock task for testing
class MockTask extends TaskBase {
  constructor(
    id: string,
    inputs: Record<string, any>,
    context: TaskContext,
    private readonly mockOutputs: Record<string, any>,
    private readonly simulateFailure: boolean = false,
    private readonly executionDelay: number = 0
  ) {
    super(id, inputs, context);
  }
  
  getTaskType(): TaskType {
    return TaskType.LLM;
  }
  
  async run(inputs: Record<string, any>): Promise<Record<string, any>> {
    // Simulate task execution delay if specified
    if (this.executionDelay > 0) {
      await new Promise(resolve => setTimeout(resolve, this.executionDelay));
    }
    
    if (this.simulateFailure) {
      throw new Error(`Simulated failure in task ${this.id}`);
    }
    
    return { ...this.mockOutputs };
  }
}

// Mock event bus for testing
class MockEventBus implements EventBus {
  public events: Event[] = [];
  private handlers = new Map<EventType, ((event: Event) => Promise<void>)[]>();
  
  async emit(event: Event): Promise<void> {
    this.events.push(event);
    const handlers = this.handlers.get(event.type) || [];
    await Promise.all(handlers.map(handler => handler(event)));
  }
  
  on<T extends Event>(
    eventType: EventType,
    handler: (event: T) => Promise<void>
  ): void {
    if (!this.handlers.has(eventType)) {
      this.handlers.set(eventType, []);
    }
    this.handlers.get(eventType)!.push(handler as (event: Event) => Promise<void>);
  }
  
  off<T extends Event>(
    eventType: EventType,
    handler: (event: T) => Promise<void>
  ): boolean {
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

// Mock task factory for testing
class MockTaskFactory implements TaskFactoryLike {
  constructor(
    private readonly mockTasks: TaskBase[] = [],
    private readonly shouldFail: boolean = false
  ) {}
  
  createTasks(config: WorkflowConfigNew, context: TaskContext): TaskBase[] {
    if (this.shouldFail) {
      throw new Error("Failed to create tasks");
    }
    return this.mockTasks;
  }
}

describe("WorkflowTaskNew", () => {
  let mockEventBus: MockEventBus;
  let mockTaskFactory: MockTaskFactory;
  let workflowTask: WorkflowTaskNew;
  
  beforeEach(() => {
    mockEventBus = new MockEventBus();
    
    // Create a basic workflow task
    workflowTask = new WorkflowTaskNew(
      "test-workflow-task",
      {
        workflowConfig: { 
          type: "value" as const, 
          value: {
            id: "nested-workflow",
            args: { input: { description: "Input value" } },
            tasks: [],
            returns: { result: { description: "Output value", reference: "tasks.task1.output" } }
          }
        },
        workflowInputs: { 
          type: "reference" as const, 
          reference: "args.inputs" 
        }
      },
      {
        rootTaskRunId: "root-123",
        taskRunId: "task-123",
        parentTaskRunId: "parent-123"
      },
      mockEventBus,
      mockTaskFactory
    );
  });
  
  it("should have the correct task type", () => {
    expect(workflowTask.getTaskType()).toBe(TaskType.WORKFLOW);
  });
  
  describe("run", () => {
    it("should execute a simple workflow with no tasks", async () => {
      // Create mock task factory with no tasks
      mockTaskFactory = new MockTaskFactory([]);
      workflowTask = new WorkflowTaskNew(
        "test-workflow-task",
        {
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
        },
        {
          rootTaskRunId: "root-123",
          taskRunId: "task-123",
          parentTaskRunId: "parent-123"
        },
        mockEventBus,
        mockTaskFactory
      );
      
      // Run the workflow task
      const result = await workflowTask.run({
        workflowConfig: {
          id: "nested-workflow",
          args: {},
          tasks: [],
          returns: {}
        },
        workflowInputs: {}
      });
      
      // Check events
      expect(mockEventBus.events).toHaveLength(2); // Started + Completed
      expect(mockEventBus.events[0].type).toBe(EventType.TASK_STARTED);
      expect(mockEventBus.events[1].type).toBe(EventType.TASK_COMPLETED);
    });
    
    it("should execute a workflow with multiple tasks", async () => {
      // Create mock tasks
      const taskContext: TaskContext = {
        rootTaskRunId: "root-123",
        taskRunId: "task-123",
        parentTaskRunId: "parent-123"
      };
      
      const mockTasks = [
        new MockTask(
          "task1",
          { input: { type: "reference" as const, reference: "args.input" } },
          taskContext,
          { output: "Task 1 output" }
        ),
        new MockTask(
          "task2",
          { input: { type: "reference" as const, reference: "tasks.task1.output" } },
          taskContext,
          { output: "Task 2 output" }
        )
      ];
      
      // Create mock task factory with tasks
      mockTaskFactory = new MockTaskFactory(mockTasks);
      workflowTask = new WorkflowTaskNew(
        "test-workflow-task",
        {
          workflowConfig: { 
            type: "value" as const, 
            value: {
              id: "nested-workflow",
              args: { input: { description: "Input value" } },
              tasks: [
                {
                  id: "task1",
                  type: TaskType.LLM,
                  inputs: { input: { type: "reference", reference: "args.input" } }
                },
                {
                  id: "task2",
                  type: TaskType.LLM,
                  inputs: { input: { type: "reference", reference: "tasks.task1.output" } }
                }
              ],
              returns: { result: { description: "Output value", reference: "tasks.task2.output" } }
            }
          },
          workflowInputs: { type: "value" as const, value: { input: "Test input" } }
        },
        taskContext,
        mockEventBus,
        mockTaskFactory
      );
      
      // Run the workflow task
      const result = await workflowTask.run({
        workflowConfig: {
          id: "nested-workflow",
          args: { input: { description: "Input value" } },
          tasks: [
            {
              id: "task1",
              type: TaskType.LLM,
              inputs: { input: { type: "reference", reference: "args.input" } }
            },
            {
              id: "task2",
              type: TaskType.LLM,
              inputs: { input: { type: "reference", reference: "tasks.task1.output" } }
            }
          ],
          returns: { result: { description: "Output value", reference: "tasks.task2.output" } }
        },
        workflowInputs: { input: "Test input" }
      });
      
      // Check result
      expect(result).toHaveProperty("result");
      expect(result.result).toBe("Task 2 output");
      
      // Check events (started/completed for workflow + tasks)
      expect(mockEventBus.events).toHaveLength(6);
    });
    
    it("should handle task failures", async () => {
      // Create mock tasks with one failing
      const taskContext: TaskContext = {
        rootTaskRunId: "root-123",
        taskRunId: "task-123",
        parentTaskRunId: "parent-123"
      };
      
      const mockTasks = [
        new MockTask(
          "task1",
          { input: { type: "reference" as const, reference: "args.input" } },
          taskContext,
          { output: "Task 1 output" }
        ),
        new MockTask(
          "task2",
          { input: { type: "reference" as const, reference: "tasks.task1.output" } },
          taskContext,
          { output: "Task 2 output" },
          true // simulate failure
        )
      ];
      
      // Create mock task factory with tasks
      mockTaskFactory = new MockTaskFactory(mockTasks);
      workflowTask = new WorkflowTaskNew(
        "test-workflow-task",
        {
          workflowConfig: { 
            type: "value" as const, 
            value: {
              id: "nested-workflow",
              args: { input: { description: "Input value" } },
              tasks: [
                {
                  id: "task1",
                  type: TaskType.LLM,
                  inputs: { input: { type: "reference", reference: "args.input" } }
                },
                {
                  id: "task2",
                  type: TaskType.LLM,
                  inputs: { input: { type: "reference", reference: "tasks.task1.output" } }
                }
              ],
              returns: { result: { description: "Output value", reference: "tasks.task2.output" } }
            }
          },
          workflowInputs: { type: "value" as const, value: { input: "Test input" } }
        },
        taskContext,
        mockEventBus,
        mockTaskFactory
      );
      
      // Run the workflow task and expect it to fail
      await expect(workflowTask.run({
        workflowConfig: {
          id: "nested-workflow",
          args: { input: { description: "Input value" } },
          tasks: [
            {
              id: "task1",
              type: TaskType.LLM,
              inputs: { input: { type: "reference", reference: "args.input" } }
            },
            {
              id: "task2",
              type: TaskType.LLM,
              inputs: { input: { type: "reference", reference: "tasks.task1.output" } }
            }
          ],
          returns: { result: { description: "Output value", reference: "tasks.task2.output" } }
        },
        workflowInputs: { input: "Test input" }
      })).rejects.toThrow();
      
      // Check events (should include failure events)
      const failureEvents = mockEventBus.events.filter(e => e.type === EventType.TASK_FAILED);
      expect(failureEvents.length).toBeGreaterThan(0); // At least one failure event
    });
    
    it("should throw error when workflowConfig is not provided", async () => {
      await expect(workflowTask.run({})).rejects.toThrow();
      await expect(workflowTask.run({ workflowInputs: {} })).rejects.toThrow();
    });
  });
  
  describe("execute", () => {
    it("should resolve references and execute the workflow", async () => {
      // Setup for execute test
      const taskContext: TaskContext = {
        rootTaskRunId: "root-123",
        taskRunId: "task-123",
        parentTaskRunId: "parent-123"
      };
      
      const mockTasks = [
        new MockTask(
          "task1",
          { input: { type: "reference" as const, reference: "args.input" } },
          taskContext,
          { output: "Task 1 output" }
        )
      ];
      
      mockTaskFactory = new MockTaskFactory(mockTasks);
      workflowTask = new WorkflowTaskNew(
        "test-workflow-task",
        {
          workflowConfig: { 
            type: "reference" as const, 
            reference: "args.config"
          },
          workflowInputs: { 
            type: "reference" as const, 
            reference: "args.inputs" 
          }
        },
        taskContext,
        mockEventBus,
        mockTaskFactory
      );
      
      // Setup execution context
      const context: ExecutionContext = {
        args: {
          config: {
            id: "nested-workflow",
            args: { input: { description: "Input value" } },
            tasks: [
              {
                id: "task1",
                type: TaskType.LLM,
                inputs: { input: { type: "reference", reference: "args.input" } }
              }
            ],
            returns: { result: { description: "Output value", reference: "tasks.task1.output" } }
          },
          inputs: { input: "Referenced input" }
        },
        taskOutputs: new Map()
      };
      
      // Execute task with context
      const result = await workflowTask.execute(context);
      
      // Verify results
      expect(result).toHaveProperty("result");
      expect(result.result).toBe("Task 1 output");
    });
  });
});