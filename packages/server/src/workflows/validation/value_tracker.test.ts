import { ValueTracker } from "./value_tracker";
import { WorkflowValidationError } from "../../../../shared/errors";
import { Value } from "../../../../shared/types";

describe("ValueTracker", () => {
  describe("workflow input registration", () => {
    it("registers arguments as available values", () => {
      const tracker = new ValueTracker();
      tracker.registerWorkflowArgs({
        input1: { description: "Input 1" },
        input2: { description: "Input 2" },
      });

      expect(tracker.isValueAvailable("args.input1")).toBe(true);
      expect(tracker.isValueAvailable("args.input2")).toBe(true);
      expect(tracker.isValueAvailable("args.input3")).toBe(false);

      const availableValues = Array.from(tracker.getAvailableValues().keys())
        .filter((v) => v.startsWith("args."))
        .sort();
      expect(availableValues).toEqual(["args.input1", "args.input2"]);
    });
  });

  describe("task output registration", () => {
    it("registers task outputs successfully", () => {
      const tracker = new ValueTracker();

      tracker.registerTaskOutputs("task1", {
        result: "some result",
        status: "completed",
      });

      expect(tracker.isValueAvailable("tasks.task1.result")).toBe(true);
      expect(tracker.isValueAvailable("tasks.task1.status")).toBe(true);

      const values = tracker.getAvailableValues();
      expect(values.has("tasks.task1.result")).toBe(true);
      expect(values.has("tasks.task1.status")).toBe(true);
    });
  });

  describe("value availability management", () => {
    it("makes values available via array", () => {
      const tracker = new ValueTracker();

      tracker.makeValuesAvailable([
        "args.value1",
        "tasks.task1.value2",
        "tasks.task2.value3",
      ]);

      expect(tracker.isValueAvailable("args.value1")).toBe(true);
      expect(tracker.isValueAvailable("tasks.task1.value2")).toBe(true);
      expect(tracker.isValueAvailable("tasks.task2.value3")).toBe(true);
      expect(tracker.isValueAvailable("tasks.task3.value4")).toBe(false);
    });

    it("makes values available via Set", () => {
      const tracker = new ValueTracker();
      const valueSet = new Set([
        "args.value1",
        "tasks.task1.value2",
        "tasks.task2.value3",
      ]);

      tracker.makeValuesAvailable(valueSet);

      expect(tracker.isValueAvailable("args.value1")).toBe(true);
      expect(tracker.isValueAvailable("tasks.task1.value2")).toBe(true);
      expect(tracker.isValueAvailable("tasks.task2.value3")).toBe(true);
      expect(tracker.isValueAvailable("tasks.task3.value4")).toBe(false);
    });

    it("handles empty arrays/sets correctly", () => {
      const tracker = new ValueTracker();

      tracker.makeValuesAvailable([]);
      expect(tracker.getAvailableValues().size).toBe(0);

      tracker.makeValuesAvailable(new Set());
      expect(tracker.getAvailableValues().size).toBe(0);
    });
  });

  describe("reference validation", () => {
    it("validates when all references are available", () => {
      const tracker = new ValueTracker();
      tracker.makeValuesAvailable(["args.input1", "tasks.task1.output1"]);

      const inputs = {
        param1: "$args.input1",
        param2: "$tasks.task1.output1",
      };

      // Should not throw since all references are available
      expect(() => {
        tracker.validateReferencesAvailable("task2", inputs);
      }).not.toThrow();
    });

    it("detects missing references", () => {
      const tracker = new ValueTracker();
      tracker.makeValuesAvailable(["args.input1"]);

      const inputs = {
        param1: "$args.input1",
        param2: "$tasks.task1.output1", // Not available
      };

      expect(() => {
        tracker.validateReferencesAvailable("task2", inputs);
      }).toThrow(WorkflowValidationError);

      expect(() => {
        tracker.validateReferencesAvailable("task2", inputs);
      }).toThrow(/not available when the task runs/);
    });

    it("ignores direct values during validation", () => {
      const tracker = new ValueTracker();

      const inputs = {
        param1: "direct string value",
        param2: 42,
        param3: { nested: "object" },
        param4: [1, 2, 3],
      };

      // Should not throw for direct values
      expect(() => {
        tracker.validateReferencesAvailable("task1", inputs);
      }).not.toThrow();
    });

    it("handles mixed direct values and references", () => {
      const tracker = new ValueTracker();
      tracker.makeValuesAvailable(["args.input1"]);

      const validInputs = {
        param1: "$args.input1",
        param2: "direct string value",
        param3: 42,
      };

      const invalidInputs = {
        param1: "$args.input1",
        param2: "direct string value",
        param3: "$tasks.task1.output1", // Not available
      };

      // Should not throw for valid scenario
      expect(() => {
        tracker.validateReferencesAvailable("task2", validInputs);
      }).not.toThrow();

      // Should throw for invalid reference
      expect(() => {
        tracker.validateReferencesAvailable("task2", invalidInputs);
      }).toThrow(/not available when the task runs/);
    });
  });

  describe("reference existence validation", () => {
    it("validates reference exists", () => {
      const tracker = new ValueTracker();
      tracker.registerTaskOutputs("task1", { result: "some value" });

      // Should not throw
      tracker.validateReferenceExists("tasks.task1.result", "Test context");
    });

    it("errors when reference does not exist", () => {
      const tracker = new ValueTracker();

      expect(() => {
        tracker.validateReferenceExists("tasks.missing.result", "Test context");
      }).toThrow(WorkflowValidationError);

      expect(() => {
        tracker.validateReferenceExists("tasks.missing.result", "Test context");
      }).toThrow(/is not produced by any workflow argument or task output/);
    });
  });

  describe("utility methods", () => {
    it("isValueAvailable returns correct status", () => {
      const tracker = new ValueTracker();
      tracker.makeValuesAvailable(["args.value1"]);

      expect(tracker.isValueAvailable("args.value1")).toBe(true);
      expect(tracker.isValueAvailable("args.value2")).toBe(false);
    });

    it("getAvailableValues returns complete list", () => {
      const tracker = new ValueTracker();
      tracker.makeValuesAvailable([
        "args.value1",
        "tasks.task1.value2",
        "tasks.task2.value3",
      ]);

      const available = tracker.getAvailableValues();
      expect(available.size).toBe(3);
      expect(available.has("args.value1")).toBe(true);
      expect(available.has("tasks.task1.value2")).toBe(true);
      expect(available.has("tasks.task2.value3")).toBe(true);
    });
  });
});
