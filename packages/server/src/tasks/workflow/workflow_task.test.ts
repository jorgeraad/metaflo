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
          type: 'value',
          value: { id: "test-workflow", tasks: [] }
        },
        inputs: {
          type: 'value',
          value: []
        }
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
          type: 'value',
          value: {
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
          }
        },
        inputs: {
          type: 'value',
          value: [
            {
              metadata: { id: "input1", description: "Input 1" },
              value: "input value 1",
            },
          ]
        }
      },
      taskContext,
      mockEventBus,
      mockTaskFactory,
      mockValidator
    );

    // Direct run function input
    const input: WorkflowTaskInput = {
      workflowConfig: {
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
      },
      inputs: [
        {
          valueId: "input1",
          parameterName: "input1",
          description: "Input 1",
          value: "input value 1",
        },
      ]
    };

    const result = await task.run(input);

    expect(mockTaskFactory.fromConfig).toHaveBeenCalledWith(input.workflowConfig);
    expect(mockWorkflowEngine.evaluate).toHaveBeenCalledWith(input.inputs);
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
          type: 'value',
          value: {
            id: "nested-workflow",
            inputs: [],
            outputs: [],
            tasks: [],
          }
        },
        inputs: {
          type: 'value',
          value: []
        }
      },
      taskContext,
      mockEventBus,
      mockTaskFactory,
      mockValidator
    );

    // Make the evaluate function throw an error for this test
    mockWorkflowEngine.evaluate.mockRejectedValueOnce(
      new Error("Nested workflow failed")
    );

    const input: WorkflowTaskInput = {
      workflowConfig: {
        id: "nested-workflow",
        inputs: [],
        outputs: [],
        tasks: [],
      },
      inputs: [],
    };

    await expect(task.run(input)).rejects.toThrow(
      "Nested workflow execution failed: Nested workflow failed"
    );
  });
});
