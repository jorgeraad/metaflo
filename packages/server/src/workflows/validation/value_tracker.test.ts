import { ValueTracker } from "./value_tracker";
import { WorkflowValidationError } from "../../../../shared/errors";
import { Value, TaskType } from "../../../../shared/types";

describe("ValueTracker", () => {
  let tracker: ValueTracker;

  beforeEach(() => {
    tracker = new ValueTracker();
  });

  describe("Workflow Arguments", () => {
    it("should track workflow argument values", () => {
      tracker.registerWorkflowArgs({
        input1: "value1",
        input2: "value2",
      });

      expect(tracker.isReferenceAvailable("args.input1")).toBe(true);
      expect(tracker.isReferenceAvailable("args.input2")).toBe(true);
      expect(tracker.isReferenceAvailable("args.input3")).toBe(false);
    });
  });

  describe("Task Outputs", () => {
    it("should track task output values", () => {
      const taskId = "task1";
      const outputs = {
        result: "task result",
        status: "completed",
      };

      tracker.registerTaskOutputs(taskId, outputs);

      expect(tracker.isReferenceAvailable("tasks.task1.result")).toBe(true);
      expect(tracker.isReferenceAvailable("tasks.task1.status")).toBe(true);
    });
  });

  describe("Reference Resolution", () => {
    it("should resolve references correctly", () => {
      tracker.registerWorkflowArgs({
        value1: "arg value 1",
      });

      tracker.registerTaskOutputs("task1", {
        value2: "task value 2",
      });

      expect(tracker.resolveReference("args.value1")).toBe("arg value 1");
      expect(tracker.resolveReference("tasks.task1.value2")).toBe(
        "task value 2"
      );
      expect(
        tracker.resolveReference("tasks.task1.nonexistent")
      ).toBeUndefined();
    });
  });

  describe("Task Schema Registration", () => {
    it("should register expected task outputs from schema", () => {
      const taskSchemas = new Map();
      taskSchemas.set(TaskType.LLM, {
        outputs: {
          generatedContent: "string",
          confidence: "number",
        },
      });

      tracker = new ValueTracker(taskSchemas);
      tracker.registerExpectedTaskOutputs("llm-task", TaskType.LLM);

      expect(
        tracker.isReferenceAvailable("tasks.llm-task.generatedContent")
      ).toBe(true);
      expect(tracker.isReferenceAvailable("tasks.llm-task.confidence")).toBe(
        true
      );
      expect(tracker.isReferenceAvailable("tasks.llm-task.nonexistent")).toBe(
        false
      );
    });
  });

  describe("Reference Validation", () => {
    it("should validate required references", () => {
      tracker.registerWorkflowArgs({
        input1: "value1",
      });

      const inputs = {
        query: "$args.input1",
        nonexistent: "$args.missing",
      };

      expect(() => {
        tracker.validateReferencesAvailable("test-task", inputs);
      }).toThrow(
        'Task test-task requires reference "$args.missing" for parameter "nonexistent" which is not available when the task runs'
      );
    });

    it("should validate reference existence", () => {
      tracker.registerTaskOutputs("task1", { result: "some value" });

      // Should not throw
      tracker.validateReferenceExists("tasks.task1.result", "Test context");

      // Should throw for missing reference
      expect(() => {
        tracker.validateReferenceExists("tasks.missing.result", "Test context");
      }).toThrow(/is not produced by any workflow argument or task output/);
    });
  });

  describe("State Management", () => {
    it("should clear all tracked values", () => {
      tracker.registerWorkflowArgs({
        input1: "value1",
      });

      tracker.registerTaskOutputs("task1", {
        output1: "value1",
      });

      tracker.clearValues();

      expect(tracker.isReferenceAvailable("args.input1")).toBe(false);
      expect(tracker.isReferenceAvailable("tasks.task1.output1")).toBe(false);
    });

    it("should reset the tracker completely", () => {
      tracker.registerWorkflowArgs({
        input1: "value1",
      });

      tracker.registerTaskOutputs("task1", {
        output1: "value1",
      });

      tracker.reset();

      expect(tracker.isReferenceAvailable("args.input1")).toBe(false);
      expect(tracker.isReferenceAvailable("tasks.task1.output1")).toBe(false);
    });

    it("should return all available values", () => {
      tracker.registerWorkflowArgs({
        input1: "value1",
      });

      tracker.registerTaskOutputs("task1", {
        output1: "task value",
      });

      const available = tracker.getAvailableValues();
      expect(available.size).toBe(2);
      expect(available.get("args.input1")).toBe("value1");
      expect(available.get("tasks.task1.output1")).toBe("task value");
    });
  });
});
