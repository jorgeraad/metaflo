import { WorkflowTask } from "./workflow_task";
import { WorkflowFactory } from "../../workflows/workflow_factory";
import { ValueMetadata, Value, TaskType } from "../../../../shared/types";
import { WorkflowTaskInput, WorkflowTaskOutput } from "./workflow_schemas";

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

  // Create a proper mock for the factory
  let mockWorkflowFactory: jest.Mocked<WorkflowFactory>;

  beforeEach(() => {
    jest.clearAllMocks();

    // Reset the mocks
    (WorkflowFactory as jest.Mock).mockImplementation(() => ({
      fromConfig: jest.fn().mockResolvedValue(mockWorkflowEngine),
      createTask: jest.fn(),
      fromWorkflowJsonString: jest.fn(),
      fromWorkflowJsonFile: jest.fn(),
    }));

    mockWorkflowFactory = new WorkflowFactory() as jest.Mocked<WorkflowFactory>;
    mockWorkflowEngine.evaluate.mockResolvedValue([
      {
        metadata: { id: "output1", description: "Output 1" },
        value: "output value 1",
      },
    ]);
  });

  it("should create a workflow task correctly", () => {
    const task = new WorkflowTask(
      "workflow-task-1",
      [
        {
          valueId: "workflow-config",
          parameterName: "workflowConfig",
          description: "The workflow configuration",
        },
        {
          valueId: "workflow-inputs",
          parameterName: "inputs",
          description: "The inputs for the workflow",
        },
      ],
      [
        {
          valueId: "workflow-outputs",
          parameterName: "outputs",
          description: "The outputs from the workflow",
        },
      ]
    );

    expect(task.taskRunId).toBe("workflow-task-1");
    expect(task["getTaskType"]()).toBe(TaskType.WORKFLOW);
  });

  it("should execute a nested workflow and return its outputs", async () => {
    const task = new WorkflowTask(
      "workflow-task-1",
      [
        {
          valueId: "workflow-config",
          parameterName: "workflowConfig",
          description: "The workflow configuration",
        },
        {
          valueId: "workflow-inputs",
          parameterName: "inputs",
          description: "The inputs for the workflow",
        },
      ],
      [
        {
          valueId: "workflow-outputs",
          parameterName: "outputs",
          description: "The outputs from the workflow",
        },
      ],
      mockWorkflowFactory
    );

    const mockWorkflowConfig = {
      id: "nested-workflow",
      inputs: [
        {
          valueId: "nested-input-1",
          parameterName: "input1",
          description: "Nested input 1",
        },
      ],
      outputs: [
        {
          valueId: "nested-output-1",
          parameterName: "output1",
          description: "Nested output 1",
        },
      ],
      tasks: [
        {
          id: "nested-task-1",
          type: TaskType.LLM,
          inputs: [
            {
              valueId: "nested-input-1",
              parameterName: "mainQuery",
              description: "Nested task input",
            },
          ],
          outputs: [
            {
              valueId: "nested-output-1",
              parameterName: "generatedContent",
              description: "Nested task output",
            },
          ],
        },
      ],
    };

    const mockInputs = [
      {
        metadata: { id: "input1", description: "Input 1" },
        value: "input value 1",
      },
    ];

    const input: WorkflowTaskInput = {
      workflowConfig: {
        metadata: { id: "workflow-config", description: "Workflow config" },
        value: mockWorkflowConfig,
      },
      inputs: mockInputs,
    };

    const result = await task.run(input);

    expect(mockWorkflowFactory.fromConfig).toHaveBeenCalledWith(
      mockWorkflowConfig
    );
    expect(mockWorkflowEngine.evaluate).toHaveBeenCalledWith(mockInputs);
    expect(result).toEqual({
      outputs: [
        {
          metadata: { id: "output1", description: "Output 1" },
          value: "output value 1",
        },
      ],
    });
  });

  it("should throw an error if nested workflow execution fails", async () => {
    const task = new WorkflowTask(
      "workflow-task-1",
      [
        {
          valueId: "workflow-config",
          parameterName: "workflowConfig",
          description: "The workflow configuration",
        },
      ],
      [
        {
          valueId: "workflow-outputs",
          parameterName: "outputs",
          description: "The outputs from the workflow",
        },
      ],
      mockWorkflowFactory
    );

    // Make the evaluate function throw an error for this test
    mockWorkflowEngine.evaluate.mockRejectedValueOnce(
      new Error("Nested workflow failed")
    );

    const mockWorkflowConfig = {
      id: "nested-workflow",
      inputs: [],
      outputs: [],
      tasks: [],
    };

    const input: WorkflowTaskInput = {
      workflowConfig: {
        metadata: { id: "workflow-config", description: "Workflow config" },
        value: mockWorkflowConfig,
      },
      inputs: [],
    };

    await expect(task.run(input)).rejects.toThrow(
      "Nested workflow execution failed: Nested workflow failed"
    );
  });
});
