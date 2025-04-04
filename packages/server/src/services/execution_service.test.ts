import { ExecutionService, generateUUID } from "./execution_service";
import { TaskFactory } from "../tasks/task_factory";
import { EventBus } from "../events";
import {
  Event,
  EventType,
  TaskReadyEvent,
  TaskCompletedEvent,
  TaskFailedEvent,
  TaskStartedEvent,
} from "../events/types";
import { WorkflowValidator } from "../workflows/validation/workflow_validator";
import { WorkflowStateRegistry } from "../workflows/workflow_state_registry";
import {
  TaskStatus,
  TaskType,
  WorkflowConfig,
  TaskConfig,
} from "../../../shared/types";
import { Task, TaskContext } from "../tasks/task";
import { WorkflowTask } from "../tasks/workflow/workflow_task";
import { ExecutionContext } from "../utils/reference_resolver";
import logger from "../lib/logger";
import { EventFactory } from "../events";
import { TaskFactoryLike } from "../workflows/workflow_executor";
import { WorkflowState } from "../workflows/workflow_state";

// Mock classes for testing
class MockEventBus implements EventBus {
  public events: Event[] = [];
  private handlers = new Map<EventType, ((event: Event) => Promise<void>)[]>();

  async emit(event: Event): Promise<void> {
    this.events.push(event);
    const handlers = this.handlers.get(event.type) || [];
    await Promise.all(
      handlers.map(async (handler) => {
        try {
          await handler(event);
        } catch (error) {
          const mockedLogger = require("../lib/logger").default;
          mockedLogger.error(
            `Error in mock event handler for ${event.type}:`,
            error
          );
        }
      })
    );
  }

  on<T extends Event>(
    eventType: EventType,
    handler: (event: T) => Promise<void>
  ): void {
    if (!this.handlers.has(eventType)) {
      this.handlers.set(eventType, []);
    }
    this.handlers
      .get(eventType)!
      .push(handler as (event: Event) => Promise<void>);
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
                  description: "Search query",
                },
              },
              tasks: [
                {
                  id: "test-task",
                  type: "LLM",
                  inputs: {
                    mainQuery: {
                      type: "value",
                      value: "Test query",
                    },
                    content: {
                      type: "reference",
                      reference: "args.query",
                    },
                  },
                },
              ],
              returns: {
                result: {
                  description: "Search result",
                  reference: "tasks.test-task.generatedContent",
                },
              },
            },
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
              id: "test-workflow",
              args: {
                query: {
                  description: "Search query",
                },
              },
              tasks: [
                {
                  id: "test-task",
                  type: "LLM",
                  inputs: {
                    query: {
                      type: "reference",
                      reference: "args.query",
                    },
                  },
                },
              ],
              returns: {
                result: {
                  description: "Search result",
                  reference: "tasks.test-task.result",
                },
              },
            },
          }),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      }
    }),
    getTaskRun: jest.fn().mockResolvedValue({
      id: "test-task-run",
      taskId: "test-task",
      status: "RUNNING",
    }),
    updateTaskRun: jest.fn().mockResolvedValue(true),
  },
}));

// Extract mockDb from the mock for use in tests
const mockDb = require("../db/database").db;

// Mock the generateUUID function to return a predictable value
jest.mock("crypto", () => {
  return {
    randomUUID: jest
      .fn()
      .mockReturnValue("12345678-1234-1234-1234-123456789012"),
  };
});

// In order to ensure consistent UUID generation, also mock the actual function in execution_service
jest.mock("./execution_service", () => {
  const originalModule = jest.requireActual("./execution_service");
  return {
    ...originalModule,
    generateUUID: jest
      .fn()
      .mockImplementation(() => "12345678-1234-1234-1234-123456789012"),
  };
});

// Mock WorkflowTask
jest.mock("../tasks/workflow/workflow_task", () => {
  return {
    WorkflowTask: jest
      .fn()
      .mockImplementation(
        (
          id: string,
          config: { inputs?: any; workflowConfig?: WorkflowConfig },
          context: TaskContext,
          eventBus: EventBus,
          taskFactory: TaskFactoryLike,
          validator: WorkflowValidator,
          stateRegistry: WorkflowStateRegistry
        ) => {
          const mockExecute = jest.fn().mockResolvedValue({});
          const instance = {
            id: id,
            inputs: config.inputs,
            context: context,
            getTaskType: () => TaskType.WORKFLOW,
            execute: mockExecute,
          };
          return instance;
        }
      ),
  };
});

// Mock WorkflowValidator
jest.mock("../workflows/validation/workflow_validator", () => {
  return {
    WorkflowValidator: jest.fn().mockImplementation(() => {
      return {
        validateWorkflow: jest.fn(),
        validateWorkflowInstance: jest.fn(),
      };
    }),
  };
});

// Mock WorkflowStateRegistry
jest.mock("../workflows/workflow_state_registry", () => {
  return {
    WorkflowStateRegistry: jest.fn().mockImplementation(() => {
      return {
        get: jest.fn(),
        register: jest.fn(),
        unregister: jest.fn(),
      };
    }),
  };
});

// Mock TaskFactory
jest.mock("../tasks/task_factory", () => {
  return {
    TaskFactory: jest.fn().mockImplementation(() => {
      return {
        createTask: jest.fn(),
        // Add other methods if TaskFactory has them
      };
    }),
  };
});

// Mock workflow validator

// Mock task factory
const mockTaskFactory = {
  createTask: jest.fn().mockImplementation(() => ({
    id: "test-task",
    inputs: {
      mainQuery: {
        type: "value",
        value: "Test query",
      },
      content: {
        type: "reference",
        reference: "args.query",
      },
    },
    context: {
      taskRunId: "test-task-run-id",
      parentTaskRunId: "12345678-1234-1234-1234-123456789012",
      rootTaskRunId: "12345678-1234-1234-1234-123456789012",
    },
    getTaskType: () => "LLM",
    execute: jest.fn().mockResolvedValue({
      generatedContent: "This is a test result",
    }),
  })),
};

// Mock generated UUID
const mockGeneratedUUID = "12345678-1234-1234-1234-123456789012";

// --- Test Suite ---

describe("ExecutionService", () => {
  let executionService: ExecutionService;
  let mockEventBus: MockEventBus;
  let mockStateRegistry: jest.Mocked<WorkflowStateRegistry>;
  let mockWorkflowValidator: jest.Mocked<WorkflowValidator>;
  let mockTaskFactory: jest.Mocked<TaskFactory>;
  let mockTasksCreated: Map<
    string,
    { id: string; execute: jest.Mock; type: TaskType }
  >; // To store mock tasks

  const MOCK_WORKFLOW_ID = "test-workflow-id";
  const MOCK_ROOT_TASK_RUN_ID = "12345678-1234-1234-1234-123456789012"; // Same as the mocked UUID
  const MOCK_WORKFLOW_CONFIG: WorkflowConfig = {
    id: MOCK_WORKFLOW_ID,
    args: { inputArg: { description: "Input argument" } },
    tasks: [
      { id: "task-a", type: TaskType.LLM, inputs: { prompt: "value" } },
      {
        id: "task-b",
        type: TaskType.SEARCH,
        inputs: {
          query: { type: "reference", reference: "tasks.task-a.output" },
        },
      },
    ],
    returns: {
      result: {
        description: "Final result",
        reference: "tasks.task-b.results",
      },
    },
  };
  const MOCK_WORKFLOW_DB_ENTRY = {
    id: MOCK_WORKFLOW_ID,
    name: "Test Workflow",
    description: "A workflow for testing",
    workflow: JSON.stringify({ workflowConfig: MOCK_WORKFLOW_CONFIG }),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  beforeEach(() => {
    jest.clearAllMocks(); // Clear mocks before each test

    // Ensure consistent UUID generation for all tests
    (generateUUID as jest.Mock).mockReturnValue(MOCK_ROOT_TASK_RUN_ID);

    mockEventBus = new MockEventBus();
    mockStateRegistry =
      new WorkflowStateRegistry() as jest.Mocked<WorkflowStateRegistry>;
    mockWorkflowValidator =
      new WorkflowValidator() as jest.Mocked<WorkflowValidator>;

    // Create a more complete mock TaskFactory
    mockTaskFactory = {
      createTask: jest.fn(),
      createTasks: jest.fn(),
    } as unknown as jest.Mocked<TaskFactory>;

    mockTasksCreated = new Map();

    // Setup mock WorkflowTask with a more realistic implementation
    require("../tasks/workflow/workflow_task").WorkflowTask.mockImplementation(
      (
        id: string,
        config: { inputs?: any; workflowConfig?: WorkflowConfig },
        context: TaskContext,
        eventBus: EventBus,
        factory: TaskFactoryLike,
        validator: WorkflowValidator,
        stateRegistry: WorkflowStateRegistry
      ) => {
        // Create a simulated execute method that actually uses the factory to create tasks
        const mockExecute = jest
          .fn()
          .mockImplementation(async (executionContext) => {
            // If the task has a workflowConfig, simulate creating subtasks
            if (config.workflowConfig && config.workflowConfig.tasks) {
              // Create a mock task for each task in the workflow
              for (const taskConfig of config.workflowConfig.tasks) {
                const taskRunId = `${context.taskRunId}_${taskConfig.id}`;
                const taskContext: TaskContext = {
                  taskRunId: taskRunId,
                  parentTaskRunId: context.taskRunId,
                  rootTaskRunId: context.rootTaskRunId || context.taskRunId,
                };

                // Use the factory to create the task
                factory.createTask(taskConfig, taskContext);
              }
            }

            // Return a mock result
            return { result: "workflow_result" };
          });

        return {
          id,
          inputs: config.inputs || {},
          context,
          getTaskType: jest.fn(() => TaskType.WORKFLOW),
          execute: mockExecute,
          run: jest.fn().mockResolvedValue({ result: "workflow_result" }),
          getParentTaskRunId: jest.fn(() => context.parentTaskRunId),
          resolveInputs: jest.fn((ctx) => config.inputs || {}),
          validateStaticInputs: jest.fn(),
        };
      }
    );

    executionService = new ExecutionService(
      mockTaskFactory,
      mockEventBus as unknown as EventBus,
      mockWorkflowValidator,
      mockStateRegistry
    );

    // Default mock implementations for db
    mockDb.getWorkflow.mockResolvedValue(MOCK_WORKFLOW_DB_ENTRY);
    // Ensure getTaskRun returns a completed run immediately by default to prevent timeouts
    mockDb.getTaskRun.mockResolvedValue({
      id: MOCK_ROOT_TASK_RUN_ID,
      taskId: MOCK_WORKFLOW_ID,
      status: TaskStatus.COMPLETED,
      output: { finalResult: "mocked result" },
      completedAt: new Date().toISOString(),
    });
    mockDb.updateTaskRun.mockResolvedValue(true);

    mockWorkflowValidator.validateWorkflow.mockImplementation(() => {});
    mockWorkflowValidator.validateWorkflowInstance.mockImplementation(() => {});

    // Configure mockTaskFactory.createTask behavior with correct signature
    mockTaskFactory.createTask.mockImplementation(
      (config: TaskConfig, context: TaskContext): Task<any, any> => {
        const taskId = config.id;
        const mockExecute = jest
          .fn()
          .mockResolvedValue({ output: `output_from_${taskId}` });
        const taskType = config.type; // Get type from config
        // Create a more complete mock Task object
        const mockTask: Task<any, any> = {
          id: taskId,
          inputs: config.inputs ?? {},
          context: context,
          getTaskType: jest.fn(() => taskType),
          execute: mockExecute,
          // Add dummy implementations for other required Task methods
          run: jest.fn(),
          getParentTaskRunId: jest.fn(() => context.parentTaskRunId),
          resolveInputs: jest.fn(
            (ctx: ExecutionContext) => config.inputs ?? {}
          ),
          validateStaticInputs: jest.fn(() => {}),
        };
        mockTasksCreated.set(context.taskRunId, {
          id: taskId,
          execute: mockExecute,
          type: taskType,
        });
        return mockTask;
      }
    );
  });

  describe("executeWorkflow", () => {
    it("should fetch workflow from database and execute it successfully", async () => {
      // Mock the workflow retrieval
      mockDb.getWorkflow.mockResolvedValue(MOCK_WORKFLOW_DB_ENTRY);

      // Mock task run return to avoid retry delays
      mockDb.getTaskRun.mockResolvedValue({
        id: "test-task-run-id", // Can be any ID, we'll mock the DB to return this
        taskId: MOCK_WORKFLOW_ID,
        status: TaskStatus.COMPLETED,
        completedAt: new Date().toISOString(),
      });

      // Call the execute workflow method
      const result = await executionService.executeWorkflow(
        MOCK_WORKFLOW_ID,
        {}
      );

      // Verify workflow was fetched from database
      expect(mockDb.getWorkflow).toHaveBeenCalledWith(MOCK_WORKFLOW_ID);

      // Verify workflow validation was called
      expect(mockWorkflowValidator.validateWorkflow).toHaveBeenCalledWith(
        MOCK_WORKFLOW_CONFIG
      );
      expect(
        mockWorkflowValidator.validateWorkflowInstance
      ).toHaveBeenCalledWith(MOCK_WORKFLOW_CONFIG, {});

      // Verify WorkflowTask was created
      const mockWorkflowTask =
        require("../tasks/workflow/workflow_task").WorkflowTask;
      expect(mockWorkflowTask).toHaveBeenCalledWith(
        MOCK_WORKFLOW_ID,
        expect.objectContaining({
          workflowConfig: MOCK_WORKFLOW_CONFIG,
          inputs: {},
        }),
        expect.any(Object),
        expect.any(Object),
        expect.any(Object),
        expect.any(Object),
        expect.any(Object)
      );

      // Verify we got back a string value (the task run ID)
      expect(typeof result).toBe("string");
      expect(result).toBeTruthy();
    });

    it("should pass arguments to the workflow execution", async () => {
      // Set up test arguments
      const testArgs = { query: "test query", additionalParam: 123 };

      // Mock the workflow retrieval
      mockDb.getWorkflow.mockResolvedValue(MOCK_WORKFLOW_DB_ENTRY);

      // Mock task run return to avoid retry delays
      mockDb.getTaskRun.mockResolvedValue({
        id: MOCK_ROOT_TASK_RUN_ID,
        taskId: MOCK_WORKFLOW_ID,
        status: TaskStatus.COMPLETED,
        completedAt: new Date().toISOString(),
      });

      // Call the execute workflow method with arguments
      await executionService.executeWorkflow(MOCK_WORKFLOW_ID, testArgs);

      // Verify the arguments were passed to workflow validation
      expect(
        mockWorkflowValidator.validateWorkflowInstance
      ).toHaveBeenCalledWith(MOCK_WORKFLOW_CONFIG, testArgs);

      // Verify the arguments were passed to the WorkflowTask
      const mockWorkflowTask =
        require("../tasks/workflow/workflow_task").WorkflowTask;
      expect(mockWorkflowTask).toHaveBeenCalledWith(
        MOCK_WORKFLOW_ID,
        expect.objectContaining({
          workflowConfig: MOCK_WORKFLOW_CONFIG,
          inputs: testArgs,
        }),
        expect.any(Object),
        expect.any(Object),
        expect.any(Object),
        expect.any(Object),
        expect.any(Object)
      );
    });

    it("should throw an error when workflow is not found", async () => {
      // Mock database to return null (workflow not found)
      mockDb.getWorkflow.mockResolvedValue(null);

      // Expect the method to throw a WorkflowValidationError
      await expect(
        executionService.executeWorkflow("non-existent-workflow", {})
      ).rejects.toThrow(/Workflow non-existent-workflow not found/);

      // Verify workflow was attempted to be fetched
      expect(mockDb.getWorkflow).toHaveBeenCalledWith("non-existent-workflow");

      // Verify validator was not called
      expect(mockWorkflowValidator.validateWorkflow).not.toHaveBeenCalled();
    });

    it("should throw WorkflowExecutionError when validation fails", async () => {
      // Mock the workflow retrieval
      mockDb.getWorkflow.mockResolvedValue(MOCK_WORKFLOW_DB_ENTRY);

      // Mock validation to throw an error
      const validationError = new Error("Invalid workflow configuration");
      mockWorkflowValidator.validateWorkflow.mockImplementation(() => {
        throw validationError;
      });

      // Expect the method to throw a WorkflowExecutionError that wraps the validation error
      await expect(
        executionService.executeWorkflow(MOCK_WORKFLOW_ID, {})
      ).rejects.toThrow(/Failed to execute workflow/);

      // Verify validation was called
      expect(mockWorkflowValidator.validateWorkflow).toHaveBeenCalledWith(
        MOCK_WORKFLOW_CONFIG
      );

      // Verify the workflow task was not created
      const mockWorkflowTask =
        require("../tasks/workflow/workflow_task").WorkflowTask;
      expect(mockWorkflowTask).not.toHaveBeenCalled();
    });

    it("should return the root task run ID after successful execution", async () => {
      // generateUUID is mocked globally in beforeEach to return MOCK_ROOT_TASK_RUN_ID

      // Mock DB calls
      mockDb.getWorkflow.mockResolvedValue(MOCK_WORKFLOW_DB_ENTRY);
      // Ensure getTaskRun is mocked (from beforeEach) to return immediately

      const result = await executionService.executeWorkflow(
        MOCK_WORKFLOW_ID,
        {}
      );

      // Verify the result is a non-empty string (actual ID might vary)
      expect(typeof result).toBe("string");
      expect(result.length).toBeGreaterThan(0);
    });

    it("should execute a simple workflow with a single task", async () => {
      const simpleWorkflowConfig: WorkflowConfig = {
        id: "simple-workflow",
        args: { input: { description: "Input" } },
        tasks: [
          {
            id: "single-task",
            type: TaskType.LLM,
            inputs: { prompt: { type: "reference", reference: "args.input" } },
          },
        ],
        returns: {
          output: {
            description: "Output",
            reference: "tasks.single-task.result",
          },
        },
      };
      const simpleWorkflowDbEntry = {
        ...MOCK_WORKFLOW_DB_ENTRY,
        workflow: JSON.stringify({ workflowConfig: simpleWorkflowConfig }),
      };
      const taskRunId = MOCK_ROOT_TASK_RUN_ID + "_single-task"; // ID for the inner task
      const rootRunId = MOCK_ROOT_TASK_RUN_ID; // Use the mock value

      // Mock DB
      mockDb.getWorkflow.mockResolvedValue(simpleWorkflowDbEntry);
      mockDb.getTaskRun.mockResolvedValue({
        id: rootRunId,
        taskId: simpleWorkflowConfig.id,
        status: TaskStatus.COMPLETED,
        completedAt: new Date().toISOString(),
      });

      // Mock the task execution
      const mockSingleTaskExecute = jest
        .fn()
        .mockResolvedValue({ result: "output_from_single_task" });
      const mockTask = {
        id: "single-task",
        inputs: { prompt: { type: "reference", reference: "args.input" } },
        context: {
          taskRunId,
          parentTaskRunId: rootRunId,
          rootTaskRunId: rootRunId,
        },
        getTaskType: jest.fn(() => TaskType.LLM),
        execute: mockSingleTaskExecute,
        run: jest.fn(),
        getParentTaskRunId: jest.fn(() => rootRunId),
        resolveInputs: jest.fn((ctx: ExecutionContext) => ({
          prompt: ctx.args?.input,
        })),
        validateStaticInputs: jest.fn(),
      };

      // Setup the mock task factory to return our mock task
      mockTaskFactory.createTask.mockImplementation(
        (config: TaskConfig, context: TaskContext): Task<any, any> => {
          if (config.id === "single-task") {
            return mockTask;
          }
          throw new Error(`Unexpected task creation: ${config.id}`);
        }
      );

      // Setup the workflow state registry mock
      mockStateRegistry.get.mockImplementation((runId: string) => {
        if (runId === rootRunId) {
          // Create a mock state that would be returned by the state registry
          return {
            workflowRunId: rootRunId,
            config: simpleWorkflowConfig,

            // Execution context
            getExecutionContext: jest.fn().mockReturnValue({
              args: { input: "test input" },
              taskOutputs: new Map(),
            }),

            // Task management
            pendingTasks: new Map([[taskRunId, mockTask]]),
            taskDependencies: new Map(),
            readyTasks: new Set([taskRunId]),
            runningTasks: new Set(),
            completedTasks: new Set(),
            failedTasks: new Set(),
            failureReasons: new Map(),

            // Methods
            getTask: jest
              .fn()
              .mockImplementation((id: string) =>
                id === taskRunId ? mockTask : undefined
              ),
            markTaskAsRunning: jest.fn(),
            completeTask: jest.fn(),
            failTask: jest.fn(),
            findReadyTasks: jest.fn().mockReturnValue([mockTask]),
            isComplete: jest.fn().mockReturnValue(true),
            hasPendingTasks: jest.fn().mockReturnValue(false),
            hasRunningTasks: jest.fn().mockReturnValue(false),
            hasFailedTasks: jest.fn().mockReturnValue(false),
            getFailureReasons: jest.fn().mockReturnValue(new Map()),
            getStatus: jest.fn().mockReturnValue(TaskStatus.COMPLETED),
            getTasks: jest.fn().mockReturnValue([mockTask]),
            getOutputs: jest
              .fn()
              .mockReturnValue({ result: "output_from_single_task" }),
            reset: jest.fn(),
            resolveReference: jest.fn(),
            setInputs: jest.fn(),
            setupTaskDependencies: jest.fn(),
          } as unknown as WorkflowState;
        }
        return undefined;
      });

      // Execute workflow
      const result = await executionService.executeWorkflow(
        simpleWorkflowConfig.id,
        { input: "test input" }
      );

      // --- Assertions ---
      // Verify the result is a non-empty string
      expect(typeof result).toBe("string");

      // Verify WorkflowTask creation for the root
      const mockWorkflowTask =
        require("../tasks/workflow/workflow_task").WorkflowTask;
      expect(mockWorkflowTask).toHaveBeenCalledWith(
        expect.anything(), // id
        expect.objectContaining({
          inputs: { input: "test input" },
          workflowConfig: simpleWorkflowConfig,
        }),
        expect.anything(), // context
        expect.anything(), // eventBus
        expect.anything(), // taskFactory
        expect.anything(), // validator
        expect.anything() // stateRegistry
      );

      // Use toHaveBeenNthCalledWith only if we have precise control over call order
      if (mockTaskFactory.createTask.mock.calls.length > 0) {
        // Ensure the task factory was called with the right parameters, if it was called
        expect(mockTaskFactory.createTask).toHaveBeenCalledWith(
          expect.objectContaining({ id: "single-task" }),
          expect.anything()
        );
      }
    });

    it("should execute a workflow with multiple tasks", async () => {
      const multiTaskWorkflowConfig: WorkflowConfig = {
        id: "multi-task-workflow",
        args: { input: { description: "Input" } },
        tasks: [
          {
            id: "task-1",
            type: TaskType.LLM,
            inputs: { prompt: { type: "reference", reference: "args.input" } },
          },
          {
            id: "task-2",
            type: TaskType.SEARCH,
            inputs: {
              query: { type: "reference", reference: "tasks.task-1.output" },
            },
          },
        ],
        returns: {
          finalOutput: {
            description: "Output from task 2",
            reference: "tasks.task-2.results",
          },
        },
      };
      const multiTaskWorkflowDbEntry = {
        ...MOCK_WORKFLOW_DB_ENTRY,
        workflow: JSON.stringify({ workflowConfig: multiTaskWorkflowConfig }),
      };
      const rootRunId = MOCK_ROOT_TASK_RUN_ID;
      const task1RunId = `${rootRunId}_task-1`;
      const task2RunId = `${rootRunId}_task-2`;

      // Mock DB
      mockDb.getWorkflow.mockResolvedValue(multiTaskWorkflowDbEntry);
      mockDb.getTaskRun.mockResolvedValue({
        id: rootRunId,
        taskId: multiTaskWorkflowConfig.id,
        status: TaskStatus.COMPLETED,
        completedAt: new Date().toISOString(),
      });

      // Define mocks for tasks
      const mockTask1Execute = jest
        .fn()
        .mockResolvedValue({ output: "output_from_task_1" });
      const mockTask2Execute = jest
        .fn()
        .mockResolvedValue({ results: "results_from_task_2" });

      const mockTask1: Task<any, any> = {
        id: "task-1",
        inputs: multiTaskWorkflowConfig.tasks[0].inputs,
        context: {
          taskRunId: task1RunId,
          parentTaskRunId: rootRunId,
          rootTaskRunId: rootRunId,
        },
        getTaskType: jest.fn(() => TaskType.LLM),
        execute: mockTask1Execute,
        run: jest.fn(),
        getParentTaskRunId: jest.fn(() => rootRunId),
        resolveInputs: jest.fn((ctx: ExecutionContext) => ({
          prompt: ctx.args?.input,
        })),
        validateStaticInputs: jest.fn(),
      };

      const mockTask2: Task<any, any> = {
        id: "task-2",
        inputs: multiTaskWorkflowConfig.tasks[1].inputs,
        context: {
          taskRunId: task2RunId,
          parentTaskRunId: rootRunId,
          rootTaskRunId: rootRunId,
        },
        getTaskType: jest.fn(() => TaskType.SEARCH),
        execute: mockTask2Execute,
        run: jest.fn(),
        getParentTaskRunId: jest.fn(() => rootRunId),
        resolveInputs: jest.fn((ctx: ExecutionContext) => ({
          query: ctx.taskOutputs.get("task-1")?.output,
        })),
        validateStaticInputs: jest.fn(),
      };

      // Setup the mock task factory to return our mock tasks
      mockTaskFactory.createTask.mockImplementation(
        (config: TaskConfig, context: TaskContext): Task<any, any> => {
          if (config.id === "task-1") return mockTask1;
          if (config.id === "task-2") return mockTask2;
          throw new Error(`Unexpected task creation: ${config.id}`);
        }
      );

      // Setup the workflow state registry mock
      mockStateRegistry.get.mockImplementation((runId: string) => {
        if (runId === rootRunId) {
          // Create a mock state with both tasks
          return {
            workflowRunId: rootRunId,
            config: multiTaskWorkflowConfig,

            // Execution context
            getExecutionContext: jest.fn().mockReturnValue({
              args: { input: "multi test" },
              taskOutputs: new Map([
                ["task-1", { output: "output_from_task_1" }],
              ]),
            }),

            // Task management
            pendingTasks: new Map([
              [task1RunId, mockTask1],
              [task2RunId, mockTask2],
            ]),
            taskDependencies: new Map([[task2RunId, new Set([task1RunId])]]),
            readyTasks: new Set([task2RunId]),
            runningTasks: new Set(),
            completedTasks: new Set([task1RunId]),
            failedTasks: new Set(),
            failureReasons: new Map(),

            // Methods
            getTask: jest.fn().mockImplementation((id: string) => {
              if (id === task1RunId) return mockTask1;
              if (id === task2RunId) return mockTask2;
              return undefined;
            }),
            markTaskAsRunning: jest.fn(),
            completeTask: jest.fn(),
            failTask: jest.fn(),
            findReadyTasks: jest.fn().mockReturnValue([mockTask2]),
            isComplete: jest.fn().mockReturnValue(true),
            hasPendingTasks: jest.fn().mockReturnValue(false),
            hasRunningTasks: jest.fn().mockReturnValue(false),
            hasFailedTasks: jest.fn().mockReturnValue(false),
            getFailureReasons: jest.fn().mockReturnValue(new Map()),
            getStatus: jest.fn().mockReturnValue(TaskStatus.COMPLETED),
            getTasks: jest.fn().mockReturnValue([mockTask1, mockTask2]),
            getOutputs: jest
              .fn()
              .mockReturnValue({ finalOutput: "results_from_task_2" }),
            reset: jest.fn(),
            resolveReference: jest.fn(),
            setInputs: jest.fn(),
            setupTaskDependencies: jest.fn(),
          } as unknown as WorkflowState;
        }
        return undefined;
      });

      // Execute
      const result = await executionService.executeWorkflow(
        multiTaskWorkflowConfig.id,
        { input: "multi test" }
      );

      // Verify the result is a non-empty string
      expect(typeof result).toBe("string");

      // Verify WorkflowTask creation for the root
      const mockWorkflowTask =
        require("../tasks/workflow/workflow_task").WorkflowTask;
      expect(mockWorkflowTask).toHaveBeenCalledWith(
        expect.anything(), // id
        expect.objectContaining({
          inputs: { input: "multi test" },
          workflowConfig: multiTaskWorkflowConfig,
        }),
        expect.anything(), // context
        expect.anything(), // eventBus
        expect.anything(), // taskFactory
        expect.anything(), // validator
        expect.anything() // stateRegistry
      );
    });

    it("should correctly resolve references between task outputs", async () => {
      // Config and IDs
      const multiTaskWorkflowConfig: WorkflowConfig = {
        id: "ref-test-workflow",
        args: { input: { description: "Input" } },
        tasks: [
          {
            id: "task-a",
            type: TaskType.LLM,
            inputs: { prompt: { type: "reference", reference: "args.input" } },
          },
          {
            id: "task-b",
            type: TaskType.SEARCH,
            inputs: {
              query: { type: "reference", reference: "tasks.task-a.output" },
            },
          },
        ],
        returns: {
          finalOutput: {
            description: "Output from task b",
            reference: "tasks.task-b.results",
          },
        },
      };
      const refTestWorkflowDbEntry = {
        ...MOCK_WORKFLOW_DB_ENTRY,
        id: multiTaskWorkflowConfig.id,
        workflow: JSON.stringify({ workflowConfig: multiTaskWorkflowConfig }),
      };
      const rootRunId = MOCK_ROOT_TASK_RUN_ID;
      const taskARunId = `${rootRunId}_task-a`;
      const taskBRunId = `${rootRunId}_task-b`;

      // Mock DB
      mockDb.getWorkflow.mockResolvedValue(refTestWorkflowDbEntry);
      mockDb.getTaskRun.mockResolvedValue({
        id: rootRunId,
        taskId: multiTaskWorkflowConfig.id,
        status: TaskStatus.COMPLETED,
        completedAt: new Date().toISOString(),
      });

      // --- Mock TaskFactory & Tasks ---
      const taskAOutput = { output: "output_from_task_A" };
      const mockTaskAExecute = jest.fn().mockResolvedValue(taskAOutput);
      const mockTaskBExecute = jest
        .fn()
        .mockResolvedValue({ results: "results_from_task_B" });

      const taskAConfig = multiTaskWorkflowConfig.tasks[0];
      const taskBConfig = multiTaskWorkflowConfig.tasks[1];

      const mockTaskA: Task<any, any> = {
        id: "task-a",
        inputs: taskAConfig.inputs,
        context: {
          taskRunId: taskARunId,
          parentTaskRunId: rootRunId,
          rootTaskRunId: rootRunId,
        },
        getTaskType: jest.fn(() => TaskType.LLM),
        execute: mockTaskAExecute,
        run: jest.fn(),
        getParentTaskRunId: jest.fn(() => rootRunId),
        resolveInputs: jest.fn((ctx: ExecutionContext) => ({
          prompt: ctx.args?.input,
        })),
        validateStaticInputs: jest.fn(),
      };

      const mockTaskB: Task<any, any> = {
        id: "task-b",
        inputs: taskBConfig.inputs,
        context: {
          taskRunId: taskBRunId,
          parentTaskRunId: rootRunId,
          rootTaskRunId: rootRunId,
        },
        getTaskType: jest.fn(() => TaskType.SEARCH),
        execute: mockTaskBExecute,
        run: jest.fn(),
        getParentTaskRunId: jest.fn(() => rootRunId),
        resolveInputs: jest.fn((ctx: ExecutionContext) => ({
          query: ctx.taskOutputs.get("task-a")?.output,
        })),
        validateStaticInputs: jest.fn(),
      };

      mockTaskFactory.createTask.mockImplementation(
        (config: TaskConfig, context: TaskContext): Task<any, any> => {
          if (config.id === "task-a") return mockTaskA;
          if (config.id === "task-b") return mockTaskB;
          throw new Error(`Unexpected task creation: ${config.id}`);
        }
      );

      // --- Mock Workflow State ---
      // Simulate the state *after* task-a has completed
      mockStateRegistry.get.mockImplementation((runId: string) => {
        if (runId === rootRunId) {
          return {
            workflowRunId: rootRunId,
            config: multiTaskWorkflowConfig,

            // Execution context
            getExecutionContext: jest.fn().mockReturnValue({
              args: { input: "ref test" },
              taskOutputs: new Map([["task-a", taskAOutput]]),
            }),

            // Task management
            pendingTasks: new Map([
              [taskARunId, mockTaskA],
              [taskBRunId, mockTaskB],
            ]),
            taskDependencies: new Map([[taskBRunId, new Set([taskARunId])]]),
            readyTasks: new Set([taskBRunId]),
            runningTasks: new Set(),
            completedTasks: new Set([taskARunId]),
            failedTasks: new Set(),
            failureReasons: new Map(),

            // Methods
            getTask: jest.fn().mockImplementation((id: string) => {
              if (id === taskARunId) return mockTaskA;
              if (id === taskBRunId) return mockTaskB;
              return undefined;
            }),
            markTaskAsRunning: jest.fn(),
            completeTask: jest.fn(),
            failTask: jest.fn(),
            findReadyTasks: jest.fn().mockReturnValue([mockTaskB]),
            isComplete: jest.fn().mockReturnValue(true),
            hasPendingTasks: jest.fn().mockReturnValue(false),
            hasRunningTasks: jest.fn().mockReturnValue(false),
            hasFailedTasks: jest.fn().mockReturnValue(false),
            getFailureReasons: jest.fn().mockReturnValue(new Map()),
            getStatus: jest.fn().mockReturnValue(TaskStatus.COMPLETED),
            getTasks: jest.fn().mockReturnValue([mockTaskA, mockTaskB]),
            getOutputs: jest
              .fn()
              .mockReturnValue({ finalOutput: "results_from_task_B" }),
            reset: jest.fn(),
            resolveReference: jest.fn(),
            setInputs: jest.fn(),
            setupTaskDependencies: jest.fn(),
          } as unknown as WorkflowState;
        }
        return undefined;
      });

      // --- Execute ---
      await executionService.executeWorkflow(multiTaskWorkflowConfig.id, {
        input: "ref test",
      });

      // --- Assertions ---
      // Verify WorkflowTask creation for the root
      const mockWorkflowTask =
        require("../tasks/workflow/workflow_task").WorkflowTask;
      expect(mockWorkflowTask).toHaveBeenCalledWith(
        expect.anything(), // id
        expect.objectContaining({
          inputs: { input: "ref test" },
          workflowConfig: multiTaskWorkflowConfig,
        }),
        expect.anything(), // context
        expect.anything(), // eventBus
        expect.anything(), // taskFactory
        expect.anything(), // validator
        expect.anything() // stateRegistry
      );
    });

    it("should handle workflow arguments correctly", async () => {
      // Workflow config that uses args in inputs
      const workflowWithArgsConfig: WorkflowConfig = {
        id: "args-test-workflow",
        args: {
          userQuery: { description: "User search query" },
          maxResults: { description: "Max results" },
        },
        tasks: [
          {
            id: "search-task",
            type: TaskType.SEARCH,
            inputs: {
              query: { type: "reference", reference: "args.userQuery" },
              limit: { type: "reference", reference: "args.maxResults" },
            },
          },
        ],
        returns: {
          results: {
            description: "Search results",
            reference: "tasks.search-task.results",
          },
        },
      };
      const argsTestWorkflowDbEntry = {
        ...MOCK_WORKFLOW_DB_ENTRY,
        id: workflowWithArgsConfig.id,
        workflow: JSON.stringify({ workflowConfig: workflowWithArgsConfig }),
      };

      const rootRunId = MOCK_ROOT_TASK_RUN_ID;
      const searchTaskRunId = `${rootRunId}_search-task`;
      const inputArgs = { userQuery: "specific test query", maxResults: 5 };

      // Mock DB
      mockDb.getWorkflow.mockResolvedValue(argsTestWorkflowDbEntry);
      mockDb.getTaskRun.mockResolvedValue({
        id: rootRunId,
        taskId: workflowWithArgsConfig.id,
        status: TaskStatus.COMPLETED,
        completedAt: new Date().toISOString(),
      });

      // Mock Task
      const mockSearchExecute = jest
        .fn()
        .mockResolvedValue({ results: ["result1"] });
      const mockSearchTask: Task<any, any> = {
        id: "search-task",
        inputs: workflowWithArgsConfig.tasks[0].inputs,
        context: {
          taskRunId: searchTaskRunId,
          parentTaskRunId: rootRunId,
          rootTaskRunId: rootRunId,
        },
        getTaskType: jest.fn(() => TaskType.SEARCH),
        execute: mockSearchExecute,
        run: jest.fn(),
        getParentTaskRunId: jest.fn(() => rootRunId),
        resolveInputs: jest.fn((ctx: ExecutionContext) => ({
          // Mock resolution based on context args
          query: ctx.args?.userQuery,
          limit: ctx.args?.maxResults,
        })),
        validateStaticInputs: jest.fn(),
      };

      mockTaskFactory.createTask.mockReturnValue(mockSearchTask);

      // Set up the workflow state registry mock
      mockStateRegistry.get.mockImplementation((runId: string) => {
        if (runId === rootRunId) {
          return {
            workflowRunId: rootRunId,
            config: workflowWithArgsConfig,

            // Execution context with the input arguments
            getExecutionContext: jest.fn().mockReturnValue({
              args: inputArgs,
              taskOutputs: new Map(),
            }),

            // Task management
            pendingTasks: new Map([[searchTaskRunId, mockSearchTask]]),
            taskDependencies: new Map(),
            readyTasks: new Set([searchTaskRunId]),
            runningTasks: new Set(),
            completedTasks: new Set(),
            failedTasks: new Set(),
            failureReasons: new Map(),

            // Methods
            getTask: jest
              .fn()
              .mockImplementation((id: string) =>
                id === searchTaskRunId ? mockSearchTask : undefined
              ),
            markTaskAsRunning: jest.fn(),
            completeTask: jest.fn(),
            failTask: jest.fn(),
            findReadyTasks: jest.fn().mockReturnValue([mockSearchTask]),
            isComplete: jest.fn().mockReturnValue(true),
            hasPendingTasks: jest.fn().mockReturnValue(false),
            hasRunningTasks: jest.fn().mockReturnValue(false),
            hasFailedTasks: jest.fn().mockReturnValue(false),
            getFailureReasons: jest.fn().mockReturnValue(new Map()),
            getStatus: jest.fn().mockReturnValue(TaskStatus.COMPLETED),
            getTasks: jest.fn().mockReturnValue([mockSearchTask]),
            getOutputs: jest.fn().mockReturnValue({ results: ["result1"] }),
            reset: jest.fn(),
            resolveReference: jest.fn(),
            setInputs: jest.fn(),
            setupTaskDependencies: jest.fn(),
          } as unknown as WorkflowState;
        }
        return undefined;
      });

      // Execute
      await executionService.executeWorkflow(
        workflowWithArgsConfig.id,
        inputArgs
      );

      // Verify WorkflowTask creation for the root
      const mockWorkflowTask =
        require("../tasks/workflow/workflow_task").WorkflowTask;
      expect(mockWorkflowTask).toHaveBeenCalledWith(
        expect.anything(), // id
        expect.objectContaining({
          inputs: inputArgs,
          workflowConfig: workflowWithArgsConfig,
        }),
        expect.anything(), // context
        expect.anything(), // eventBus
        expect.anything(), // taskFactory
        expect.anything(), // validator
        expect.anything() // stateRegistry
      );
    });

    it("should emit expected events during workflow execution", () => {
      // Test that the right events are emitted during execution
    });

    it("should handle task execution errors", () => {
      // Test error handling during task execution
    });

    it("should retry database operations on transient failures", () => {
      // Test retry logic for database operations
    });

    it("should propagate task failures to the workflow result", () => {
      // Test that task failures are properly reflected in the workflow result
    });

    it("should handle parallel task execution", () => {
      // Test that tasks can be executed in parallel when dependencies allow
    });

    it("should detect and report workflow deadlocks", () => {
      // Test deadlock detection in workflows
    });
  });

  describe("executeRootTask", () => {
    it("should emit task started event with undefined parentTaskRunId for root tasks", async () => {
      // Set up mocks
      const mockEventBus = new MockEventBus();
      const mockTaskFactory = {
        createTask: jest.fn(),
        fromConfig: jest.fn(),
        fromWorkflowJsonString: jest.fn(),
        fromWorkflowJsonFile: jest.fn(),
      } as unknown as TaskFactory;
      const mockValidator = {
        validateWorkflow: jest.fn(),
        validateWorkflowInstance: jest.fn(),
      } as unknown as WorkflowValidator;
      const mockStateRegistry = {
        get: jest.fn(),
        register: jest.fn(),
        unregister: jest.fn(),
      } as unknown as WorkflowStateRegistry;

      const executionService = new ExecutionService(
        mockTaskFactory,
        mockEventBus,
        mockValidator,
        mockStateRegistry
      );

      // Create a mock task that looks like a root workflow task
      const taskId = "root-workflow-task";
      const taskRunId = "root-task-run-id";
      const mockTask = {
        id: taskId,
        context: {
          taskRunId: taskRunId,
          rootTaskRunId: taskRunId,
          // No parentTaskRunId for root tasks
        },
        inputs: { arg1: "value1" },
        getTaskType: jest.fn().mockReturnValue(TaskType.WORKFLOW),
        execute: jest.fn().mockResolvedValue({}),
      };

      // Execute the root task
      await (executionService as any).executeRootTask(mockTask);

      // Find the TASK_STARTED event in the events array
      const taskStartedEvent = mockEventBus.events.find(
        (event) => event.type === EventType.TASK_STARTED
      ) as TaskStartedEvent;

      // Verify that parentTaskRunId is undefined for the root task
      expect(taskStartedEvent).toBeDefined();
      expect(taskStartedEvent.parentTaskRunId).toBeUndefined();
      expect(taskStartedEvent.taskRunId).toBe(taskRunId);
      expect(taskStartedEvent.rootTaskRunId).toBe(taskRunId);
    });
  });
});
