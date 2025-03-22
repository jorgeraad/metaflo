import { Task, TaskContext } from "./task";
import { TaskType, TaskInputs } from "../../../shared/types";
import { ExecutionContext } from "../utils/reference_resolver";
import * as ReferenceResolver from "../utils/reference_resolver";

// Mock reference resolver functions
jest.mock("../utils/reference_resolver", () => {
  const original = jest.requireActual("../utils/reference_resolver");
  return {
    ...original,
    resolveInputs: jest.fn().mockImplementation((inputs, context, taskId) => {
      return { mockedResolved: true };
    }),
  };
});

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
    return TaskType.LLM;
  }

  async run(inputs: any): Promise<any> {
    return { result: inputs };
  }
}

describe("Task class integration", () => {
  // Basic task context
  const taskContext: TaskContext = {
    taskRunId: "test-task-run",
    rootTaskRunId: "test-workflow-run",
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("delegates to reference resolver for resolving inputs", () => {
    const task = new TestTask(
      "test-task",
      {
        someInput: "$args.value",
      },
      taskContext
    );

    const executionContext: ExecutionContext = {
      args: { value: "test value" },
      taskOutputs: new Map(),
    };

    const resolvedInputs = task.resolveInputs(executionContext);

    // Verify that resolveInputs was called with the right parameters
    expect(ReferenceResolver.resolveInputs).toHaveBeenCalledWith(
      task.inputs,
      executionContext,
      "test-task"
    );

    // Verify we got the mocked result back
    expect(resolvedInputs).toEqual({ mockedResolved: true });
  });

  it("passes resolved inputs to run() during execute()", async () => {
    const task = new TestTask(
      "test-task",
      {
        someInput: "$args.value",
      },
      taskContext
    );

    // Create a spy on the run method
    const runSpy = jest.spyOn(task, "run");

    const executionContext: ExecutionContext = {
      args: { value: "test value" },
      taskOutputs: new Map(),
    };

    await task.execute(executionContext);

    // Verify that run was called with resolved inputs
    expect(runSpy).toHaveBeenCalledWith({ mockedResolved: true });
  });
});
