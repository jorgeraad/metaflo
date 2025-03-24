import { WorkflowTask } from "./workflow_task";
import { ValueMetadata, Value, TaskType } from "../../../../shared/types";
import { WorkflowTaskInput, WorkflowTaskOutput } from "./workflow_schemas";
import { EventBus } from "../../events";
import { WorkflowValidator } from "../../workflows/validation/workflow_validator";

// Mock the WorkflowFactory
jest.mock("../../workflows/workflow_factory");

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
  });

  it("should create a workflow task correctly", () => {
    // Create task context
    const taskContext = {
      taskRunId: "workflow-task-1",
      rootTaskRunId: "root-workflow-run",
    };

    // Create task with reference-based inputs
    const task = new WorkflowTask(
      "workflow-task-1",
      {
        workflowConfig: {
          type: "value",
          value: {
            id: "test-workflow",
            args: {
              input1: { description: "Test input 1" },
            },
            tasks: [
              {
                id: "test-task-1",
                type: TaskType.LLM,
                inputs: {
                  mainQuery: "$args.input1",
                },
              },
            ],
            returns: {
              output1: {
                description: "Test output 1",
                reference: "tasks.test-task-1.generatedContent",
              },
            },
          },
        },
        inputs: {
          type: "value",
          value: {
            input1: "test input value",
          },
        },
      },
      taskContext,
      mockEventBus,
      mockTaskFactory,
      mockValidator
    );

    expect(task.context.taskRunId).toBe("workflow-task-1");
    expect(task.getTaskType()).toBe(TaskType.WORKFLOW);
  });

  it("should execute a nested workflow and return its outputs", async () => {
    // Create task context
    const taskContext = {
      taskRunId: "workflow-task-1",
      rootTaskRunId: "root-workflow-run",
    };

    // Create task with reference-based inputs
    const task = new WorkflowTask(
      "workflow-task-1",
      {
        workflowConfig: {
          type: "value",
          value: {
            id: "nested-workflow",
            args: {
              input1: { description: "Nested input 1" },
            },
            tasks: [
              {
                id: "nested-task-1",
                type: TaskType.LLM,
                inputs: {
                  mainQuery: "$args.input1",
                },
              },
            ],
            returns: {
              output1: {
                description: "Nested output 1",
                reference: "tasks.nested-task-1.generatedContent",
              },
            },
          },
        },
        inputs: {
          type: "value",
          value: {
            input1: "input value 1",
          },
        },
      },
      taskContext,
      mockEventBus,
      mockTaskFactory,
      mockValidator
    );

    // Direct run function input
    const input: WorkflowTaskInput = {
      workflowConfig: {
        type: "value",
        value: {
          id: "nested-workflow",
          args: {
            input1: { description: "Nested input 1" },
          },
          tasks: [
            {
              id: "nested-task-1",
              type: TaskType.LLM,
              inputs: {
                mainQuery: "$args.input1",
              },
            },
          ],
          returns: {
            output1: {
              description: "Nested output 1",
              reference: "tasks.nested-task-1.generatedContent",
            },
          },
        },
      },
      inputs: {
        type: "value",
        value: {
          input1: "input value 1",
        },
      },
    };

    // Mock execution context
    const executionContext = {
      args: {},
      taskOutputs: new Map(),
    };

    // Execute the task
    const result = await task.execute(executionContext);

    // Verify that the task factory was called
    expect(mockTaskFactory.fromConfig).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "nested-workflow",
      })
    );

    // Verify that the workflow was executed
    expect(mockWorkflowEngine.evaluate).toHaveBeenCalled();

    // Check the result structure
    expect(result).toHaveProperty("outputs");
    expect(result.outputs[0]).toHaveProperty("value", "output value 1");
  });

  it("should handle workflow execution errors", async () => {
    // Create task context
    const taskContext = {
      taskRunId: "error-workflow-task",
      rootTaskRunId: "root-workflow-run",
    };

    // Create workflow task
    const task = new WorkflowTask(
      "error-workflow-task",
      {
        workflowConfig: {
          type: "value",
          value: {
            id: "error-workflow",
            args: {
              input1: { description: "Error test input" },
            },
            tasks: [
              {
                id: "error-task-1",
                type: TaskType.LLM,
                inputs: {
                  mainQuery: "$args.input1",
                },
              },
            ],
            returns: {
              output1: {
                description: "Error test output",
                reference: "tasks.error-task-1.generatedContent",
              },
            },
          },
        },
        inputs: {
          type: "value",
          value: {
            input1: "error test input",
          },
        },
      },
      taskContext,
      mockEventBus,
      mockTaskFactory,
      mockValidator
    );

    // Make the workflow engine throw an error
    mockWorkflowEngine.evaluate.mockRejectedValue(
      new Error("Workflow execution failed")
    );

    // Mock execution context
    const executionContext = {
      args: {},
      taskOutputs: new Map(),
    };

    // Expect the execution to throw
    await expect(task.execute(executionContext)).rejects.toThrow(
      "Workflow execution failed"
    );
  });
});
