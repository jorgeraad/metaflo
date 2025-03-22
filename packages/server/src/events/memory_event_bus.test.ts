import { MemoryEventBus } from "./memory_event_bus";
import { EventFactory } from "./event_factory";
import { EventType } from "./types";
describe("MemoryEventBus", () => {
  let eventBus: MemoryEventBus;
  let mockLogger: jest.Mock;

  beforeEach(() => {
    mockLogger = jest.fn();
    eventBus = new MemoryEventBus(mockLogger);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it("should register event handlers", () => {
    const handler = jest.fn();

    eventBus.on(EventType.TASK_STARTED, handler);

    expect(eventBus.getRegisteredEventTypes()).toContain(
      EventType.TASK_STARTED
    );
    expect(eventBus.getRegisteredEventTypes().length).toBe(1);
  });

  it("should emit events to registered handlers", async () => {
    const handler = jest.fn().mockResolvedValue(undefined);
    const event = EventFactory.createTaskStartedEvent({
      taskId: "task-1",
      taskRunId: "task-run-1",
      rootTaskRunId: "workflow-1",
      taskType: "TEST_TASK",
      taskConfig: { test: true },
    });

    eventBus.on(EventType.TASK_STARTED, handler);
    await eventBus.emit(event);

    expect(handler).toHaveBeenCalledWith(event);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("should not call handlers for other event types", async () => {
    const taskStartedHandler = jest.fn().mockResolvedValue(undefined);
    const taskCompletedHandler = jest.fn().mockResolvedValue(undefined);

    const event = EventFactory.createTaskStartedEvent({
      taskId: "task-1",
      taskRunId: "task-run-1",
      rootTaskRunId: "workflow-1",
      taskType: "TEST_TASK",
      taskConfig: { test: true },
    });

    eventBus.on(EventType.TASK_STARTED, taskStartedHandler);
    eventBus.on(EventType.TASK_COMPLETED, taskCompletedHandler);

    await eventBus.emit(event);

    expect(taskStartedHandler).toHaveBeenCalledWith(event);
    expect(taskCompletedHandler).not.toHaveBeenCalled();
  });

  it("should log events being emitted", async () => {
    const event = EventFactory.createTaskStartedEvent({
      taskId: "task-1",
      taskRunId: "task-run-1",
      rootTaskRunId: "workflow-1",
      taskType: "TEST_TASK",
      taskConfig: { test: true },
    });

    await eventBus.emit(event);

    expect(mockLogger).toHaveBeenCalledWith(
      expect.stringContaining(`Emitting event: ${event.type}`)
    );
  });

  it("should remove event handlers with off method", async () => {
    const handler = jest.fn().mockResolvedValue(undefined);
    const event = EventFactory.createTaskStartedEvent({
      taskId: "task-1",
      taskRunId: "task-run-1",
      rootTaskRunId: "workflow-1",
      taskType: "TEST_TASK",
      taskConfig: { test: true },
    });

    eventBus.on(EventType.TASK_STARTED, handler);
    expect(eventBus.getRegisteredEventTypes()).toContain(
      EventType.TASK_STARTED
    );

    const removed = eventBus.off(EventType.TASK_STARTED, handler);
    expect(removed).toBe(true);
    expect(eventBus.getRegisteredEventTypes()).not.toContain(
      EventType.TASK_STARTED
    );

    // Emit the event to verify handler not called
    await eventBus.emit(event);
    expect(handler).not.toHaveBeenCalled();
  });

  it("should handle errors in event handlers gracefully", async () => {
    const errorHandler = jest.fn().mockRejectedValue(new Error("Test error"));
    const successHandler = jest.fn().mockResolvedValue(undefined);

    const event = EventFactory.createTaskStartedEvent({
      taskId: "task-1",
      taskRunId: "task-run-1",
      rootTaskRunId: "workflow-1",
      taskType: "TEST_TASK",
      taskConfig: { test: true },
    });

    eventBus.on(EventType.TASK_STARTED, errorHandler);
    eventBus.on(EventType.TASK_STARTED, successHandler);

    await eventBus.emit(event);

    // Both handlers should have been called
    expect(errorHandler).toHaveBeenCalledWith(event);
    expect(successHandler).toHaveBeenCalledWith(event);

    // Error should have been logged
    expect(mockLogger).toHaveBeenCalledWith(
      expect.stringContaining("Error in event handler")
    );
  });
});
