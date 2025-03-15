import { Task, Value, ParameterMapping } from "./task";
import { MemoryEventBus, EventType } from "../events";
import { TaskType } from "../../../shared/types";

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
class TestTask extends Task {
  constructor(
    id: string,
    inputMappings: ParameterMapping[] = [],
    outputMappings: ParameterMapping[] = [],
    eventEmitter?: any
  ) {
    super(id, inputMappings, outputMappings, eventEmitter);
  }

  protected getTaskType(): TaskType {
    return TaskType.LLM; // Using LLM just as an example
  }

  async run(inputs: any): Promise<any> {
    // Return the input value directly in the result property
    return { result: inputs.input?.value || "default" };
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
    // Create a task with the test event bus
    const task = new TestTask(
      "test-task",
      [
        {
          parameterName: "input",
          valueId: "input",
          description: "Test input",
        },
      ],
      [
        {
          parameterName: "result",
          valueId: "result",
          description: "Test output",
        },
      ],
      eventBus
    );

    // Create input values
    const values = new Map<string, Value>();
    values.set("__workflowRunId__", {
      metadata: { id: "__workflowRunId__", description: "Workflow run ID" },
      value: "test-workflow-run",
    });
    values.set("input", {
      metadata: { id: "input", description: "Test input" },
      value: "test-value",
    });

    // Execute the task
    await task.execute(values);

    // Verify TASK_STARTED event was emitted
    expect(mockStartHandler).toHaveBeenCalledTimes(1);
    expect(mockStartHandler.mock.calls[0][0]).toMatchObject({
      type: "TASK_STARTED",
      taskId: "test-task",
      workflowRunId: "test-workflow-run",
      taskType: "LLM",
    });

    // Verify TASK_COMPLETED event was emitted with the correct output
    expect(mockCompleteHandler).toHaveBeenCalledTimes(1);
    const completedEvent = mockCompleteHandler.mock.calls[0][0];
    expect(completedEvent).toHaveProperty("type", "TASK_COMPLETED");
    expect(completedEvent).toHaveProperty("taskId", "test-task");
    expect(completedEvent).toHaveProperty("workflowRunId", "test-workflow-run");
    expect(completedEvent.output).toHaveProperty("result", "test-value");

    // Verify TASK_FAILED event was not emitted
    expect(mockErrorHandler).not.toHaveBeenCalled();
  });

  it("emits TASK_FAILED event when task execution fails", async () => {
    // Create a task that will throw an error
    const task = new TestTask("error-task", [], [], eventBus);

    // Mock the run method to throw an error
    task.run = jest.fn().mockRejectedValue(new Error("Test error"));

    // Create input values
    const values = new Map<string, Value>();
    values.set("__workflowRunId__", {
      metadata: { id: "__workflowRunId__", description: "Workflow run ID" },
      value: "test-workflow-run",
    });

    // Execute the task (should throw)
    await expect(task.execute(values)).rejects.toThrow();

    // Verify TASK_STARTED event was emitted
    expect(mockStartHandler).toHaveBeenCalledTimes(1);

    // Verify TASK_FAILED event was emitted with the error message
    expect(mockErrorHandler).toHaveBeenCalledTimes(1);
    expect(mockErrorHandler.mock.calls[0][0]).toMatchObject({
      type: "TASK_FAILED",
      taskId: "error-task",
      workflowRunId: "test-workflow-run",
      error: "Test error",
    });

    // Verify TASK_COMPLETED event was not emitted
    expect(mockCompleteHandler).not.toHaveBeenCalled();
  });

  it("emits TASK_FAILED event when a required value is missing", async () => {
    // Create a task with an input mapping that requires a value
    const task = new TestTask(
      "missing-value-task",
      [
        {
          parameterName: "requiredInput",
          valueId: "missing-value",
          description: "Required input value",
        },
      ],
      [],
      eventBus
    );

    // Create input values without the required value
    const values = new Map<string, Value>();
    values.set("__workflowRunId__", {
      metadata: { id: "__workflowRunId__", description: "Workflow run ID" },
      value: "test-workflow-run",
    });

    // Execute the task (should throw)
    await expect(task.execute(values)).rejects.toThrow();

    // Verify TASK_STARTED event was emitted
    expect(mockStartHandler).toHaveBeenCalledTimes(1);

    // Verify TASK_FAILED event was emitted with the error message
    expect(mockErrorHandler).toHaveBeenCalledTimes(1);
    expect(mockErrorHandler.mock.calls[0][0]).toMatchObject({
      type: "TASK_FAILED",
      taskId: "missing-value-task",
      workflowRunId: "test-workflow-run",
      error:
        'Required value "missing-value" not available for task missing-value-task',
    });

    // Verify TASK_COMPLETED event was not emitted
    expect(mockCompleteHandler).not.toHaveBeenCalled();
  });

  it("uses default 'unknown' workflow run ID if not provided", async () => {
    // Create a task with the test event bus
    const task = new TestTask("test-task", [], [], eventBus);

    // Create input values without workflow run ID
    const values = new Map<string, Value>();

    // Execute the task
    await task.execute(values);

    // Verify TASK_STARTED event was emitted with 'unknown' workflowRunId
    expect(mockStartHandler).toHaveBeenCalledTimes(1);
    expect(mockStartHandler.mock.calls[0][0]).toMatchObject({
      workflowRunId: "unknown",
    });
  });
});
