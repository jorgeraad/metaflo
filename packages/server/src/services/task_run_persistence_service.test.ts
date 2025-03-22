import { TaskRunPersistenceService } from "./task_run_persistence_service";
import { MemoryEventBus, EventFactory } from "../events";
import { db } from "../db/database";

// Mock the database
jest.mock("../db/database", () => {
  return {
    db: {
      createTaskRun: jest.fn().mockResolvedValue({}),
      updateTaskRun: jest.fn().mockResolvedValue({}),
      getWorkflowRun: jest.fn(),
      updateWorkflowRun: jest.fn().mockResolvedValue({}),
      listTaskRuns: jest.fn(),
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
      createdAt: new Date().toISOString(),
      run: {
        id: "workflow-run-1",
        workflowId: "workflow-1",
        status: "RUNNING",
        startedAt: new Date().toISOString(),
        tasks: [],
      },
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
      expect.any(String), // task run ID is randomly generated
      "workflow-run-1", // workflow run ID
      "task-1", // task ID
      expect.objectContaining({
        taskId: "task-1",
        status: "RUNNING",
        startedAt: expect.any(String),
      })
    );

    // Verify that the workflow run was updated with the new task
    expect(db.updateWorkflowRun).toHaveBeenCalledTimes(1);
    expect(db.updateWorkflowRun).toHaveBeenCalledWith(
      "workflow-run-1",
      expect.objectContaining({
        tasks: expect.arrayContaining([
          expect.objectContaining({
            taskId: "task-1",
            status: "RUNNING",
          }),
        ]),
      })
    );
  });

  it("updates a task run when a WORKFLOW_TASK_COMPLETED event is received", async () => {
    // Mock task run to be found
    const mockTaskRun = {
      id: "task-run-1",
      workflowRunId: "workflow-run-1",
      taskId: "task-1",
      createdAt: new Date().toISOString(),
      run: {
        id: "task-run-1",
        taskId: "task-1",
        status: "RUNNING",
        startedAt: new Date().toISOString(),
      },
    };

    // Mock workflow run to be returned by getWorkflowRun
    const mockWorkflowRun = {
      id: "workflow-run-1",
      workflowId: "workflow-1",
      createdAt: new Date().toISOString(),
      run: {
        id: "workflow-run-1",
        workflowId: "workflow-1",
        status: "RUNNING",
        startedAt: new Date().toISOString(),
        tasks: [mockTaskRun.run],
      },
    };

    // Set up the mocks
    (db.listTaskRuns as jest.Mock).mockResolvedValue([mockTaskRun]);
    (db.getWorkflowRun as jest.Mock).mockResolvedValue(mockWorkflowRun);

    // Create and emit a task completed event
    const event = EventFactory.createTaskCompletedEvent({
      taskRunId: "task-1",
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
        taskId: "task-1",
        status: "COMPLETED",
        completedAt: expect.any(String),
        output: [{ result: "success" }],
      })
    );

    // Verify that the workflow run was updated with the updated task
    expect(db.updateWorkflowRun).toHaveBeenCalledTimes(1);
  });

  it("updates a task run when a TASK_FAILED event is received", async () => {
    // Mock task run to be found
    const mockTaskRun = {
      id: "task-run-1",
      workflowRunId: "workflow-run-1",
      taskId: "task-1",
      createdAt: new Date().toISOString(),
      run: {
        id: "task-run-1",
        taskId: "task-1",
        status: "RUNNING",
        startedAt: new Date().toISOString(),
      },
    };

    // Mock workflow run to be returned by getWorkflowRun
    const mockWorkflowRun = {
      id: "workflow-run-1",
      workflowId: "workflow-1",
      createdAt: new Date().toISOString(),
      run: {
        id: "workflow-run-1",
        workflowId: "workflow-1",
        status: "RUNNING",
        startedAt: new Date().toISOString(),
        tasks: [mockTaskRun.run],
      },
    };

    // Set up the mocks
    (db.listTaskRuns as jest.Mock).mockResolvedValue([mockTaskRun]);
    (db.getWorkflowRun as jest.Mock).mockResolvedValue(mockWorkflowRun);

    // Create and emit a task failed event
    const event = EventFactory.createTaskFailedEvent({
      taskRunId: "task-1",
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
        taskId: "task-1",
        status: "FAILED",
        completedAt: expect.any(String),
        error: "Test error message",
      })
    );

    // Verify that the workflow run was updated with the updated task
    expect(db.updateWorkflowRun).toHaveBeenCalledTimes(1);
  });

  it("handles errors gracefully when a task run is not found", async () => {
    // Set up the mock to return no task runs
    (db.listTaskRuns as jest.Mock).mockResolvedValue([]);

    // Spy on console.warn
    const consoleWarnSpy = jest.spyOn(console, "warn").mockImplementation();

    // Create and emit a task completed event
    const event = EventFactory.createTaskCompletedEvent({
      taskRunId: "task-1",
      parentTaskRunId: "workflow-run-1",
      taskType: "LLM",
      outputs: [{ result: "success" }],
    });

    await eventBus.emit(event);

    // Verify that a warning was logged
    expect(consoleWarnSpy).toHaveBeenCalledWith(
      expect.stringContaining("Task run not found for task task-1")
    );

    // Verify that updateTaskRun was not called
    expect(db.updateTaskRun).not.toHaveBeenCalled();

    // Restore console.warn
    consoleWarnSpy.mockRestore();
  });

  it("handles errors gracefully when database operations fail", async () => {
    // Mock a database error
    (db.createTaskRun as jest.Mock).mockRejectedValue(
      new Error("Database error")
    );

    // Spy on console.error
    const consoleErrorSpy = jest.spyOn(console, "error").mockImplementation();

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
    expect(consoleErrorSpy).toHaveBeenCalled();
    expect(consoleErrorSpy.mock.calls[0][0]).toContain(
      "Error handling task started event"
    );

    // Restore console.error
    consoleErrorSpy.mockRestore();
  });
});
