import { EventFactory } from "../event_factory";
import * as crypto from "crypto";

// Mock crypto.randomUUID
jest.mock("crypto", () => {
  return {
    ...jest.requireActual("crypto"),
    randomUUID: jest
      .fn()
      .mockReturnValue("00000000-0000-0000-0000-000000000000"),
  };
});

describe("EventFactory", () => {
  const mockUUID = "00000000-0000-0000-0000-000000000000";

  beforeEach(() => {
    // Mock Date.now to return a fixed timestamp
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2023-01-01T12:00:00Z"));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("should create task started events with correct structure", () => {
    const params = {
      taskId: "task-1",
      workflowRunId: "workflow-1",
      taskType: "TEST_TASK",
      taskConfig: { test: true },
    };

    const event = EventFactory.createTaskStartedEvent(params);

    expect(event).toEqual({
      id: mockUUID,
      timestamp: "2023-01-01T12:00:00.000Z",
      type: "TASK_STARTED",
      ...params,
    });
  });

  it("should create task completed events with correct structure", () => {
    const params = {
      taskId: "task-1",
      workflowRunId: "workflow-1",
      output: { result: "success" },
    };

    const event = EventFactory.createTaskCompletedEvent(params);

    expect(event).toEqual({
      id: mockUUID,
      timestamp: "2023-01-01T12:00:00.000Z",
      type: "TASK_COMPLETED",
      ...params,
    });
  });

  it("should create task failed events with correct structure", () => {
    const params = {
      taskId: "task-1",
      workflowRunId: "workflow-1",
      error: "Test error message",
    };

    const event = EventFactory.createTaskFailedEvent(params);

    expect(event).toEqual({
      id: mockUUID,
      timestamp: "2023-01-01T12:00:00.000Z",
      type: "TASK_FAILED",
      ...params,
    });
  });

  it("should create workflow run started events with correct structure", () => {
    const params = {
      workflowRunId: "workflow-1",
      workflowId: "workflow-definition-1",
      inputs: [{ value: "input-1" }],
    };

    const event = EventFactory.createWorkflowRunStartedEvent(params);

    expect(event).toEqual({
      id: mockUUID,
      timestamp: "2023-01-01T12:00:00.000Z",
      type: "WORKFLOW_RUN_STARTED",
      ...params,
    });
  });

  it("should create workflow run completed events with correct structure", () => {
    const params = {
      workflowRunId: "workflow-1",
      outputs: [{ value: "output-1" }],
      duration: "1000",
    };

    const event = EventFactory.createWorkflowRunCompletedEvent(params);

    expect(event).toEqual({
      id: mockUUID,
      timestamp: "2023-01-01T12:00:00.000Z",
      type: "WORKFLOW_RUN_COMPLETED",
      ...params,
    });
  });

  it("should create workflow run failed events with correct structure", () => {
    const params = {
      workflowRunId: "workflow-1",
      error: "Workflow execution failed",
    };

    const event = EventFactory.createWorkflowRunFailedEvent(params);

    expect(event).toEqual({
      id: mockUUID,
      timestamp: "2023-01-01T12:00:00.000Z",
      type: "WORKFLOW_RUN_FAILED",
      ...params,
    });
  });
});
