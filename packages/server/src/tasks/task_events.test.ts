import { Task, Value, TaskContext } from "./task";
import { MemoryEventBus, EventType } from "../events";
import { TaskType, TaskInputs, ParameterValue } from "../../../shared/types";

// Mock the task validator
jest.mock("../workflows/validation/task_validator", () => {
  return {
    TaskValidator: jest.fn().mockImplementation(() => {
      return {
        validateStaticInputs: jest.fn(),
        validateSingleInput: jest.fn(),
        validateOutput: jest.fn(),
      };
    }),
  };
});

// Create a simple test task implementation
class TestTask extends Task<any, any> {
  constructor(
    id: string,
    inputs: TaskInputs = {},
    context: TaskContext
  ) {
    super(id, inputs, context);
  }

  getTaskType(): TaskType {
    return TaskType.LLM; // Using LLM just as an example
  }

  async run(inputs: any): Promise<any> {
    // Return the input value directly in the result property
    return { result: inputs.input || "default" };
  }
}

describe("Task Events", () => {
  let eventBus: MemoryEventBus;
  let mockStartHandler: jest.Mock;
  let mockCompleteHandler: jest.Mock;
  let mockErrorHandler: jest.Mock;

  beforeEach(() => {
    // Create a new event bus for each test
    eventBus = new MemoryEventBus();

    // Set up mock event handlers
    mockStartHandler = jest.fn().mockResolvedValue(undefined);
    mockCompleteHandler = jest.fn().mockResolvedValue(undefined);
    mockErrorHandler = jest.fn().mockResolvedValue(undefined);

    // Register mock handlers
    eventBus.on(EventType.TASK_STARTED, mockStartHandler);
    eventBus.on(EventType.TASK_COMPLETED, mockCompleteHandler);
    eventBus.on(EventType.TASK_FAILED, mockErrorHandler);
  });

  it("emits TASK_STARTED and TASK_COMPLETED events on successful execution", async () => {
    // Create task context
    const taskContext: TaskContext = {
      taskRunId: "test-task-run",
      rootTaskRunId: "test-workflow-run",
      parentTaskRunId: "test-workflow-run"
    };

    // Create a task with the test event bus and reference-based inputs
    const task = new TestTask(
      "test-task",
      {
        input: {
          type: 'value',
          value: "test-value"
        }
      },
      taskContext
    );

    // Create execution context
    const executionContext = {
      args: { testArg: "test-arg-value" },
      taskOutputs: new Map()
    };

    // Execute the task
    await task.execute(executionContext);

    // Verify TASK_STARTED event was emitted
    expect(mockStartHandler).toHaveBeenCalledTimes(1);
    expect(mockStartHandler.mock.calls[0][0]).toMatchObject({
      type: "TASK_STARTED",
      taskId: "test-task",
      taskRunId: "test-task-run",
      rootTaskRunId: "test-workflow-run",
      taskType: "LLM",
    });

    // Verify TASK_COMPLETED event was emitted with the correct output
    expect(mockCompleteHandler).toHaveBeenCalledTimes(1);
    const completedEvent = mockCompleteHandler.mock.calls[0][0];
    expect(completedEvent).toHaveProperty("type", "TASK_COMPLETED");
    expect(completedEvent).toHaveProperty("taskRunId", "test-task-run");
    expect(completedEvent).toHaveProperty("parentTaskRunId", "test-workflow-run");
    expect(completedEvent.outputs[0]).toHaveProperty("result", "test-value");

    // Verify TASK_FAILED event was not emitted
    expect(mockErrorHandler).not.toHaveBeenCalled();
  });

  it("emits TASK_FAILED event when task execution fails", async () => {
    // Create task context
    const taskContext: TaskContext = {
      taskRunId: "error-task-run",
      rootTaskRunId: "test-workflow-run",
      parentTaskRunId: "test-workflow-run"
    };

    // Create a task with the test event bus
    const task = new TestTask(
      "error-task",
      {},
      taskContext
    );

    // Mock the run method to throw an error
    task.run = jest.fn().mockRejectedValue(new Error("Test error"));

    // Create execution context
    const executionContext = {
      args: {},
      taskOutputs: new Map()
    };

    // Execute the task (should throw)
    await expect(task.execute(executionContext)).rejects.toThrow();

    // Verify TASK_STARTED event was emitted
    expect(mockStartHandler).toHaveBeenCalledTimes(1);

    // Verify TASK_FAILED event was emitted with the error message
    expect(mockErrorHandler).toHaveBeenCalledTimes(1);
    expect(mockErrorHandler.mock.calls[0][0]).toMatchObject({
      type: "TASK_FAILED",
      taskRunId: "error-task-run",
      parentTaskRunId: "test-workflow-run",
      error: "Test error",
    });

    // Verify TASK_COMPLETED event was not emitted
    expect(mockCompleteHandler).not.toHaveBeenCalled();
  });

  it("emits TASK_FAILED event when a reference cannot be resolved", async () => {
    // Create task context
    const taskContext: TaskContext = {
      taskRunId: "missing-ref-task-run",
      rootTaskRunId: "test-workflow-run",
      parentTaskRunId: "test-workflow-run"
    };

    // Create a task with the test event bus and a reference that won't resolve
    const task = new TestTask(
      "missing-ref-task",
      {
        requiredInput: {
          type: 'reference',
          reference: 'tasks.nonexistent.output'
        }
      },
      taskContext
    );

    // Create execution context without the required reference
    const executionContext = {
      args: {},
      taskOutputs: new Map()
    };

    // Execute the task (should throw)
    await expect(task.execute(executionContext)).rejects.toThrow();

    // Verify TASK_STARTED event was emitted
    expect(mockStartHandler).toHaveBeenCalledTimes(1);

    // Verify TASK_FAILED event was emitted with the error message
    expect(mockErrorHandler).toHaveBeenCalledTimes(1);
    expect(mockErrorHandler.mock.calls[0][0]).toMatchObject({
      type: "TASK_FAILED",
      taskRunId: "missing-ref-task-run",
      parentTaskRunId: "test-workflow-run",
      error: expect.stringContaining("Reference"),
    });

    // Verify TASK_COMPLETED event was not emitted
    expect(mockCompleteHandler).not.toHaveBeenCalled();
  });

  it("executes successfully with a minimal task context", async () => {
    // Create minimal task context with only taskRunId
    const taskContext: TaskContext = {
      taskRunId: "minimal-task-run",
      rootTaskRunId: "minimal-task-run"
    };

    // Create a task with the test event bus
    const task = new TestTask(
      "minimal-task",
      {},
      taskContext
    );

    // Create execution context
    const executionContext = {
      args: {},
      taskOutputs: new Map()
    };

    // Execute the task
    await task.execute(executionContext);

    // Verify TASK_STARTED event was emitted with the task run ID
    expect(mockStartHandler).toHaveBeenCalledTimes(1);
    expect(mockStartHandler.mock.calls[0][0]).toMatchObject({
      taskRunId: "minimal-task-run",
      rootTaskRunId: "minimal-task-run"
    });
  });
});
