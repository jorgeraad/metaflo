import { Task, Value, TaskContext } from "./task";
import { MemoryEventBus, EventType } from "../events";
import { TaskType, TaskInputs, WorkflowConfig } from "../../../shared/types";
import { ExecutionService } from "../services/execution_service";
import { TaskFactory } from "./task_factory";
import { WorkflowValidator } from "../workflows/validation/workflow_validator";
import { WorkflowState } from "../workflows/workflow_state";
import { WorkflowStateRegistry } from "../workflows/workflow_state_registry";

// Mock the database module
jest.mock("../db/database", () => ({
  db: {
    createTaskRun: jest.fn().mockResolvedValue({}),
    updateTaskRun: jest.fn().mockResolvedValue({}),
    getWorkflowRun: jest.fn().mockResolvedValue({}),
    updateWorkflowRun: jest.fn().mockResolvedValue({}),
    listTaskRuns: jest.fn().mockResolvedValue([]),
    getTaskRun: jest.fn().mockResolvedValue({}),
  },
}));

// Mock the task validator
jest.mock("../workflows/validation/task_validator", () => {
  return {
    TaskValidator: jest.fn().mockImplementation(() => {
      return {
        validateResolvedInputs: jest.fn(),
        validateParameterInputs: jest.fn(),
        validateOutput: jest.fn(),
      };
    }),
  };
});

// Create a simple test task implementation
class TestTask extends Task<any, any> {
  constructor(id: string, inputs: TaskInputs = {}, context: TaskContext) {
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
  let executionService: ExecutionService;
  let taskFactory: TaskFactory;
  let workflowValidator: WorkflowValidator;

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

    // Create mock task factory
    taskFactory = new TaskFactory(eventBus, new WorkflowStateRegistry());

    // Create workflow validator
    workflowValidator = new WorkflowValidator();

    // Create execution service
    executionService = new ExecutionService(
      taskFactory,
      eventBus,
      workflowValidator,
      new WorkflowStateRegistry()
    );
  });

  it("emits TASK_STARTED and TASK_COMPLETED events on successful execution", async () => {
    // Create task context
    const taskContext: TaskContext = {
      taskRunId: "test-task-run",
      rootTaskRunId: "test-workflow-run",
      parentTaskRunId: "test-workflow-run",
    };

    // Create a task with the test event bus and reference-based inputs
    const task = new TestTask(
      "test-task",
      {
        input: {
          type: "value",
          value: "test-value",
        },
      },
      taskContext
    );

    // Create workflow config
    const workflowConfig: WorkflowConfig = {
      id: "test-workflow",
      args: {
        testArg: { description: "Test argument" },
      },
      tasks: [
        {
          id: "test-task",
          type: TaskType.LLM,
          inputs: {
            input: "$args.testArg",
          },
        },
      ],
      returns: {
        output: {
          description: "Test output",
          reference: "tasks.test-task.result",
        },
      },
    };

    // Create workflow state
    const workflowState = new WorkflowState(
      workflowConfig,
      [task],
      "test-workflow-run"
    );
    workflowState.setInputs({ testArg: "test-arg-value" });

    // Execute the task using the execution service
    await executionService.executeTask(task, workflowState);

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
    expect(completedEvent).toHaveProperty(
      "parentTaskRunId",
      "test-workflow-run"
    );
    expect(completedEvent.outputs[0]).toMatchObject({
      result: {
        type: "value",
        value: "test-value",
      },
    });

    // Verify TASK_FAILED event was not emitted
    expect(mockErrorHandler).not.toHaveBeenCalled();
  });

  it("emits TASK_FAILED event when task execution fails", async () => {
    // Create task context
    const taskContext: TaskContext = {
      taskRunId: "error-task-run",
      rootTaskRunId: "test-workflow-run",
      parentTaskRunId: "test-workflow-run",
    };

    // Create a task with the test event bus
    const task = new TestTask("error-task", {}, taskContext);

    // Mock the run method to throw an error
    task.run = jest.fn().mockRejectedValue(new Error("Test error"));

    // Create workflow config
    const workflowConfig: WorkflowConfig = {
      id: "error-workflow",
      args: {},
      tasks: [
        {
          id: "error-task",
          type: TaskType.LLM,
          inputs: {},
        },
      ],
      returns: {
        output: {
          description: "Error output",
          reference: "tasks.error-task.result",
        },
      },
    };

    // Create workflow state
    const workflowState = new WorkflowState(
      workflowConfig,
      [task],
      "test-workflow-run"
    );

    // Execute the task using the execution service (should throw)
    await expect(
      executionService.executeTask(task, workflowState)
    ).rejects.toThrow();

    // Verify TASK_STARTED event was emitted
    expect(mockStartHandler).toHaveBeenCalledTimes(1);

    // Verify TASK_FAILED event was emitted with the error message
    expect(mockErrorHandler).toHaveBeenCalledTimes(1);
    expect(mockErrorHandler.mock.calls[0][0]).toMatchObject({
      type: "TASK_FAILED",
      taskRunId: "error-task-run",
      parentTaskRunId: "test-workflow-run",
      error: "Task execution failed for LLM task error-task: Test error",
    });

    // Verify TASK_COMPLETED event was not emitted
    expect(mockCompleteHandler).not.toHaveBeenCalled();
  });

  it("emits TASK_FAILED event when a reference cannot be resolved", async () => {
    // Create task context
    const taskContext: TaskContext = {
      taskRunId: "missing-ref-task-run",
      rootTaskRunId: "test-workflow-run",
      parentTaskRunId: "test-workflow-run",
    };

    // Create a task with the test event bus and a reference that won't resolve
    const task = new TestTask(
      "missing-ref-task",
      {
        requiredInput: {
          type: "reference",
          reference: "$args.missing",
        },
      },
      taskContext
    );

    // Create workflow config
    const workflowConfig: WorkflowConfig = {
      id: "missing-ref-workflow",
      args: {},
      tasks: [
        {
          id: "missing-ref-task",
          type: TaskType.LLM,
          inputs: {
            requiredInput: "$args.missing",
          },
        },
      ],
      returns: {
        output: {
          description: "Missing ref output",
          reference: "tasks.missing-ref-task.result",
        },
      },
    };

    // Create workflow state
    const workflowState = new WorkflowState(
      workflowConfig,
      [task],
      "test-workflow-run"
    );

    // Execute the task using the execution service (should throw)
    await expect(
      executionService.executeTask(task, workflowState)
    ).rejects.toThrow(
      'Task execution failed for LLM task missing-ref-task: Reference "$args.missing" could not be resolved for task missing-ref-task, parameter "reference"'
    );

    // Verify TASK_STARTED event was emitted
    expect(mockStartHandler).toHaveBeenCalledTimes(1);

    // Verify TASK_FAILED event was emitted with the error message
    expect(mockErrorHandler).toHaveBeenCalledTimes(1);
    expect(mockErrorHandler.mock.calls[0][0]).toMatchObject({
      type: "TASK_FAILED",
      taskRunId: "missing-ref-task-run",
      parentTaskRunId: "test-workflow-run",
      error:
        'Task execution failed for LLM task missing-ref-task: Reference "$args.missing" could not be resolved for task missing-ref-task, parameter "reference"',
    });

    // Verify TASK_COMPLETED event was not emitted
    expect(mockCompleteHandler).not.toHaveBeenCalled();
  });

  it("executes successfully with a minimal task context", async () => {
    // Create minimal task context with only taskRunId
    const taskContext: TaskContext = {
      taskRunId: "minimal-task-run",
      rootTaskRunId: "minimal-task-run",
    };

    // Create a task with the test event bus
    const task = new TestTask("minimal-task", {}, taskContext);

    // Create workflow config
    const workflowConfig: WorkflowConfig = {
      id: "minimal-workflow",
      args: {},
      tasks: [
        {
          id: "minimal-task",
          type: TaskType.LLM,
          inputs: {},
        },
      ],
      returns: {
        output: {
          description: "Minimal output",
          reference: "tasks.minimal-task.result",
        },
      },
    };

    // Create workflow state
    const workflowState = new WorkflowState(
      workflowConfig,
      [task],
      "minimal-task-run"
    );

    // Execute the task using the execution service
    await executionService.executeTask(task, workflowState);

    // Verify TASK_STARTED event was emitted with the task run ID
    expect(mockStartHandler).toHaveBeenCalledTimes(1);
    expect(mockStartHandler.mock.calls[0][0]).toMatchObject({
      taskRunId: "minimal-task-run",
      rootTaskRunId: "minimal-task-run",
    });
  });
});
