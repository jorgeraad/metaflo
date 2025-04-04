import { WorkflowTask } from "./workflow_task";
import { TaskType } from "../../../../shared/types";
import { WorkflowTaskInput, WorkflowTaskOutput } from "./workflow_schemas";
import { EventBus } from "../../events";
import { WorkflowValidator } from "../../workflows/validation/workflow_validator";

// Mock the TaskFactory
jest.mock("../../tasks/task_factory");

// Don't globally mock WorkflowExecutor - we'll mock it in each test
jest.mock("../../workflows/workflow_executor", () => {
  return {
    WorkflowExecutor: jest.fn(),
    createTasksFromConfig: jest.fn(),
  };
});

describe("WorkflowTask", () => {
  const mockWorkflowEngine = {
    evaluate: jest.fn(),
    onStart: jest.fn(),
    onComplete: jest.fn(),
    onError: jest.fn(),
    onTaskStart: jest.fn(),
    onTaskComplete: jest.fn(),
    onTaskError: jest.fn(),
    valueStore: new Map(),
  };

  // Create a mock for the task factory
  let mockTaskFactory: any;
  let mockEventBus: any;
  let mockValidator: any;
  let mockWorkflowStateRegistry: any;
  let mockWorkflowExecutor: any;

  beforeEach(() => {
    jest.clearAllMocks();

    // Create a mock event bus
    mockEventBus = {
      on: jest.fn(),
      off: jest.fn(),
      emit: jest.fn().mockResolvedValue(undefined),
    };

    // Create a mock task factory
    mockTaskFactory = {
      createTask: jest.fn(),
      fromConfig: jest.fn().mockResolvedValue(mockWorkflowEngine),
      fromWorkflowJsonString: jest.fn(),
      fromWorkflowJsonFile: jest.fn(),
    };

    // Create a mock validator
    mockValidator = new WorkflowValidator();
    mockWorkflowEngine.evaluate.mockResolvedValue([
      {
        metadata: { id: "output1", description: "Output 1" },
        value: "output value 1",
      },
    ]);

    // Create a mock workflow state registry with the required methods
    mockWorkflowStateRegistry = {
      get: jest.fn(),
      register: jest.fn(),
      unregister: jest.fn(),
      remove: jest.fn(), // Adding the missing remove function
    };

    // Reset the WorkflowExecutor mock
    const WorkflowExecutorModule = require("../../workflows/workflow_executor");
    mockWorkflowExecutor = {
      execute: jest.fn(),
    };
    WorkflowExecutorModule.WorkflowExecutor.mockImplementation(
      (
        workflowRunId: string,
        rootTaskRunId: string,
        parentTaskRunId: string,
        workflowConfig: any,
        workflowArgs: any,
        eventBus: any,
        taskFactory: any,
        validator: any,
        stateRegistry: any,
        onSuccess: (outputs: any) => Promise<void>,
        onError: (error: Error) => Promise<void>
      ) => {
        // Store the callbacks for later use in tests
        mockWorkflowExecutor.onSuccess = onSuccess;
        mockWorkflowExecutor.onError = onError;
        return mockWorkflowExecutor;
      }
    );
  });

  it("should create a workflow task correctly", () => {
    // Setup test data
    const taskId = "test-workflow-task";
    const inputs = {
      workflowConfig: {
        id: "test-workflow",
        args: {}, // Add empty args to fix lint error
        tasks: [
          {
            id: "test-task",
            type: TaskType.LLM,
            inputs: {
              prompt: "test prompt",
            },
          },
        ],
        returns: {
          result: {
            description: "Result",
            reference: "tasks.test-task.result",
          },
        },
      },
      inputs: {
        query: "test query",
      },
    };
    const context = {
      taskRunId: "test-run-id",
      rootTaskRunId: "root-run-id",
      parentTaskRunId: "parent-run-id",
    };

    // Create the workflow task
    const workflowTask = new WorkflowTask(
      taskId,
      inputs,
      context,
      mockEventBus,
      mockTaskFactory,
      mockValidator,
      mockWorkflowStateRegistry
    );

    // Assert that the task was created correctly
    expect(workflowTask.id).toBe(taskId);
    expect(workflowTask["context"]).toBe(context);
    expect(workflowTask["eventBus"]).toBe(mockEventBus);
    expect(workflowTask["taskFactory"]).toBe(mockTaskFactory);
    expect(workflowTask["workflowValidator"]).toBe(mockValidator);
    expect(workflowTask["workflowStateRegistry"]).toBe(
      mockWorkflowStateRegistry
    );
    expect(workflowTask.getTaskType()).toBe(TaskType.WORKFLOW);
  });

  it("should execute a nested workflow and return its outputs", async () => {
    // Setup test data
    const taskId = "nested-workflow-task";
    const inputs = {
      workflowConfig: {
        id: "nested-workflow",
        args: {}, // Add empty args to fix lint error
        tasks: [
          {
            id: "nested-task",
            type: TaskType.LLM,
            inputs: {
              prompt: "nested prompt",
            },
          },
        ],
        returns: {
          result: {
            description: "Result",
            reference: "tasks.nested-task.result",
          },
        },
      },
      inputs: {
        query: "nested query",
      },
    };
    const context = {
      taskRunId: "nested-run-id",
      rootTaskRunId: "root-run-id",
      parentTaskRunId: "parent-run-id",
    };

    // Expected output from workflow execution
    const expectedOutputs = {
      result: "workflow execution result",
    };

    // Mock the executor to resolve with our expected output
    mockWorkflowExecutor.execute.mockResolvedValue(expectedOutputs);

    // Create the workflow task
    const workflowTask = new WorkflowTask(
      taskId,
      inputs,
      context,
      mockEventBus,
      mockTaskFactory,
      mockValidator,
      mockWorkflowStateRegistry
    );

    // Execute the workflow task
    const workflowInput: WorkflowTaskInput = {
      workflowConfig: inputs.workflowConfig,
      inputs: inputs.inputs,
    };

    // Start executing the workflow (but don't await yet)
    const resultPromise = workflowTask.run(workflowInput);

    // Manually trigger the onSuccess callback to simulate completion
    // This should happen after the WorkflowExecutor is created but before the workflow task finishes
    await mockWorkflowExecutor.onSuccess(expectedOutputs);

    // Now await the result
    const result = await resultPromise;

    // Assert that the workflow was executed correctly and returns the expected outputs
    expect(result).toEqual(expectedOutputs);
    expect(mockEventBus.emit).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "TASK_COMPLETED",
      })
    );
  });

  it("should handle workflow execution errors", async () => {
    // Setup test data
    const taskId = "error-workflow-task";
    const inputs = {
      workflowConfig: {
        id: "error-workflow",
        args: {}, // Add empty args to fix lint error
        tasks: [
          {
            id: "error-task",
            type: TaskType.LLM,
            inputs: {
              prompt: "error prompt",
            },
          },
        ],
        returns: {
          result: {
            description: "Result",
            reference: "tasks.error-task.result",
          },
        },
      },
      inputs: {
        query: "error query",
      },
    };
    const context = {
      taskRunId: "error-run-id",
      rootTaskRunId: "root-run-id",
      parentTaskRunId: "parent-run-id",
    };

    // Create the workflow task
    const workflowTask = new WorkflowTask(
      taskId,
      inputs,
      context,
      mockEventBus,
      mockTaskFactory,
      mockValidator,
      mockWorkflowStateRegistry
    );

    // Test with missing workflow configuration
    const invalidInput = {
      inputs: inputs.inputs,
    } as unknown as WorkflowTaskInput;

    await expect(workflowTask.run(invalidInput)).rejects.toThrow(
      "Missing required workflow configuration"
    );

    // Test executor throwing an error
    mockWorkflowExecutor.execute.mockRejectedValue(
      new Error("Execution failed")
    );

    // Execute and expect error with proper workflow configuration
    const workflowInput: WorkflowTaskInput = {
      workflowConfig: inputs.workflowConfig,
      inputs: inputs.inputs,
    };

    await expect(workflowTask.run(workflowInput)).rejects.toThrow(
      "Workflow execution failed: Execution failed"
    );

    // Test with executor emitting task failed event
    mockWorkflowExecutor.execute.mockImplementation(async () => {
      // Simulate the error callback being called
      const error = new Error("Execution error");
      await mockWorkflowExecutor.onError(error);
      throw error;
    });

    // Execute and expect error
    await expect(workflowTask.run(workflowInput)).rejects.toThrow(
      "Workflow execution failed: Execution error"
    );
    expect(mockEventBus.emit).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "TASK_FAILED",
      })
    );
  });
});
