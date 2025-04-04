import { TaskRunPersistenceService } from "./task_run_persistence_service";
import { MemoryEventBus, EventFactory } from "../events";
import { db } from "../db/database";

// Mock the logger
jest.mock("../lib/logger", () => {
  const mockLogger = {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
    child: jest.fn().mockReturnThis(),
  };
  return {
    default: mockLogger,
    __esModule: true,
  };
});

// Get the mocked logger
const mockLogger = require("../lib/logger").default;

// Mock the database
jest.mock("../db/database", () => {
  return {
    db: {
      createTaskRun: jest.fn().mockResolvedValue({}),
      getTaskRun: jest.fn(),
      updateTaskRun: jest.fn().mockResolvedValue({}),
      getWorkflowRun: jest.fn(),
      updateWorkflowRun: jest.fn().mockResolvedValue({}),
      listTaskRuns: jest.fn(),
      getTaskRunsByParent: jest.fn().mockResolvedValue([]),
      createWorkflowRun: jest.fn().mockResolvedValue({}),
    },
  };
});

describe("TaskRunPersistenceService", () => {
  let eventBus: MemoryEventBus;
  let service: TaskRunPersistenceService;

  beforeEach(() => {
    // Reset all mocks
    jest.clearAllMocks();

    // Create a new event bus for each test
    eventBus = new MemoryEventBus();

    // Create the service with the test event bus
    service = new TaskRunPersistenceService(eventBus);
  });

  it("creates a task run when a TASK_STARTED event is received", async () => {
    // Mock workflow run to be returned by getWorkflowRun
    const mockWorkflowRun = {
      id: "workflow-run-1",
      workflowId: "workflow-1",
      status: "RUNNING",
      startedAt: new Date().toISOString(),
      tasks: [],
    };

    // Set up the mock to return the workflow run
    (db.getWorkflowRun as jest.Mock).mockResolvedValue(mockWorkflowRun);

    // Create and emit a task started event
    const event = EventFactory.createTaskStartedEvent({
      taskId: "task-1",
      taskRunId: "task-run-1",
      rootTaskRunId: "workflow-run-1",
      taskType: "LLM",
      taskConfig: { inputs: [], outputs: [] },
    });

    await eventBus.emit(event);

    // Verify that createTaskRun was called with the right parameters
    expect(db.createTaskRun).toHaveBeenCalledTimes(1);
    expect(db.createTaskRun).toHaveBeenCalledWith(
      "task-run-1",
      "workflow-run-1",
      "task-1",
      expect.objectContaining({
        id: "task-run-1",
        taskId: "task-1",
        taskType: "LLM",
        status: "RUNNING",
        startedAt: expect.any(String),
        rootTaskRunId: "workflow-run-1",
      }),
      undefined
    );
  });

  it("updates a task run when a WORKFLOW_TASK_COMPLETED event is received", async () => {
    // Mock task run to be found
    const mockTaskRun = {
      id: "task-run-1",
      taskId: "task-1",
      status: "RUNNING",
      startedAt: new Date().toISOString(),
      rootTaskRunId: "workflow-run-1",
    };

    // Set up the mocks
    (db.getTaskRun as jest.Mock).mockResolvedValue(mockTaskRun);

    // Create and emit a task completed event
    const event = EventFactory.createTaskCompletedEvent({
      taskRunId: "task-run-1",
      parentTaskRunId: "workflow-run-1",
      taskType: "LLM",
      outputs: [{ result: "success" }],
    });

    await eventBus.emit(event);

    // Verify that updateTaskRun was called with the right parameters
    expect(db.updateTaskRun).toHaveBeenCalledTimes(1);
    expect(db.updateTaskRun).toHaveBeenCalledWith(
      "task-run-1",
      expect.objectContaining({
        id: "task-run-1",
        taskId: "task-1",
        status: "COMPLETED",
        completedAt: expect.any(String),
        output: [{ result: "success" }],
      })
    );
  });

  it("updates a task run when a TASK_FAILED event is received", async () => {
    // Mock task run to be found
    const mockTaskRun = {
      id: "task-run-1",
      taskId: "task-1",
      status: "RUNNING",
      startedAt: new Date().toISOString(),
      rootTaskRunId: "workflow-run-1",
    };

    // Set up the mocks
    (db.getTaskRun as jest.Mock).mockResolvedValue(mockTaskRun);

    // Create and emit a task failed event
    const event = EventFactory.createTaskFailedEvent({
      taskRunId: "task-run-1",
      parentTaskRunId: "workflow-run-1",
      taskType: "LLM",
      error: "Test error message",
    });

    await eventBus.emit(event);

    // Verify that updateTaskRun was called with the right parameters
    expect(db.updateTaskRun).toHaveBeenCalledTimes(1);
    expect(db.updateTaskRun).toHaveBeenCalledWith(
      "task-run-1",
      expect.objectContaining({
        id: "task-run-1",
        taskId: "task-1",
        status: "FAILED",
        completedAt: expect.any(String),
        error: "Test error message",
      })
    );
  });

  it("handles errors gracefully when a task run is not found", async () => {
    // Set up the mock to return no task run
    (db.getTaskRun as jest.Mock).mockResolvedValue(null);

    // Reset the logger mocks
    mockLogger.warn.mockClear();

    // Create and emit a task completed event
    const event = EventFactory.createTaskCompletedEvent({
      taskRunId: "task-1",
      parentTaskRunId: "workflow-run-1",
      taskType: "LLM",
      outputs: [{ result: "success" }],
    });

    await eventBus.emit(event);

    // Verify that a warning was logged
    expect(mockLogger.warn).toHaveBeenCalledWith(
      expect.objectContaining({
        taskRunId: "task-1",
        parentTaskRunId: "workflow-run-1",
      }),
      "Task run not found"
    );

    // Verify that updateTaskRun was not called
    expect(db.updateTaskRun).not.toHaveBeenCalled();
  });

  it("handles errors gracefully when database operations fail", async () => {
    // Mock a database error
    (db.createTaskRun as jest.Mock).mockRejectedValue(
      new Error("Database error")
    );

    // Reset the logger mocks
    mockLogger.error.mockClear();

    // Create and emit a task started event
    const event = EventFactory.createTaskStartedEvent({
      taskId: "task-1",
      taskRunId: "task-run-1",
      rootTaskRunId: "workflow-run-1",
      taskType: "LLM",
      taskConfig: { inputs: [], outputs: [] },
    });

    // This should not throw an error
    await eventBus.emit(event);

    // Verify that an error was logged
    expect(mockLogger.error).toHaveBeenCalled();
    expect(mockLogger.error).toHaveBeenCalledWith(
      expect.objectContaining({ err: expect.any(Error) }),
      "Error handling task started event"
    );
  });
});
