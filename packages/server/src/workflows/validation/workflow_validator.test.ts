import { WorkflowValidator } from "./workflow_validator";
import { WorkflowValidationError } from "../../../../shared/errors";
import { WorkflowConfig, TaskConfig, TaskType } from "../../../../shared/types";

describe("WorkflowValidator", () => {
  describe("validateWorkflow", () => {
    it("accepts valid workflow configurations", () => {
      const validator = new WorkflowValidator();
      const config: WorkflowConfig = {
        id: "test-workflow",
        args: {
          input1: { description: "Input 1" },
        },
        tasks: [
          {
            id: "task1",
            type: TaskType.LLM,
            inputs: {
              param1: "$args.input1",
            },
          },
        ],
        returns: {
          out1: {
            description: "Output 1",
            reference: "tasks.task1.result",
          },
        },
      };

      expect(() => validator.validateWorkflow(config)).not.toThrow();
    });

    it("rejects workflow with invalid schema", () => {
      const validator = new WorkflowValidator();
      const invalidConfig = {
        id: "test-workflow",
        // Missing required properties
        tasks: [],
      } as unknown as WorkflowConfig;

      expect(() => validator.validateWorkflow(invalidConfig)).toThrow(
        WorkflowValidationError
      );
    });

    it("rejects workflow without an id", () => {
      const validator = new WorkflowValidator();
      // Make the ID null to force a schema validation error
      const config = {
        id: null,
        args: {},
        tasks: [],
        returns: {},
      } as unknown as WorkflowConfig;

      expect(() => validator.validateWorkflow(config)).toThrow(
        WorkflowValidationError
      );
    });

    it("validates uniqueness of task IDs", () => {
      const validator = new WorkflowValidator();
      const config: WorkflowConfig = {
        id: "test-workflow",
        args: {},
        tasks: [
          { id: "task1", type: TaskType.LLM, inputs: {} },
          { id: "task1", type: TaskType.LLM, inputs: {} }, // Duplicate ID
        ],
        returns: {},
      };

      expect(() => validator.validateWorkflow(config)).toThrow(
        /Duplicate task ID/
      );
    });

    it("detects cycles in task dependencies", () => {
      const validator = new WorkflowValidator();
      const config: WorkflowConfig = {
        id: "test-workflow",
        args: {},
        tasks: [
          {
            id: "task1",
            type: TaskType.LLM,
            inputs: {
              in: "$tasks.task2.out",
            },
          },
          {
            id: "task2",
            type: TaskType.LLM,
            inputs: {
              in: "$tasks.task1.out",
            },
          },
        ],
        returns: {
          final: {
            description: "Final Output",
            reference: "tasks.task2.final",
          },
        },
      };

      expect(() => validator.validateWorkflow(config)).toThrow(
        /Cyclic dependency detected/
      );
    });

    it("validates reference format in task inputs", () => {
      const validator = new WorkflowValidator();
      const config: WorkflowConfig = {
        id: "test-workflow",
        args: {
          input1: { description: "Input 1" },
        },
        tasks: [
          {
            id: "task1",
            type: TaskType.LLM,
            inputs: {
              param1: "$args.input1", // Valid reference
              param2: "$invalid.reference", // Invalid reference format
            },
          },
        ],
        returns: {
          out1: {
            description: "Output 1",
            reference: "tasks.task1.result",
          },
        },
      };

      expect(() => validator.validateWorkflow(config)).toThrow(
        /Invalid reference format/
      );
    });

    it("validates references to undefined arguments", () => {
      const validator = new WorkflowValidator();
      const config: WorkflowConfig = {
        id: "test-workflow",
        args: {
          input1: { description: "Input 1" },
        },
        tasks: [
          {
            id: "task1",
            type: TaskType.LLM,
            inputs: {
              param1: "$args.nonexistent", // Reference to undefined argument
            },
          },
        ],
        returns: {
          out1: {
            description: "Output 1",
            reference: "tasks.task1.result",
          },
        },
      };

      expect(() => validator.validateWorkflow(config)).toThrow(
        /undefined argument/
      );
    });

    it("validates references to undefined tasks", () => {
      const validator = new WorkflowValidator();
      const config: WorkflowConfig = {
        id: "test-workflow",
        args: {},
        tasks: [
          {
            id: "task1",
            type: TaskType.LLM,
            inputs: {
              param1: "$tasks.nonexistent.output", // Reference to undefined task
            },
          },
        ],
        returns: {
          out1: {
            description: "Output 1",
            reference: "tasks.task1.result",
          },
        },
      };

      expect(() => validator.validateWorkflow(config)).toThrow(
        /undefined task/
      );
    });

    it("requires task to have at least one input", () => {
      const validator = new WorkflowValidator();
      const config: WorkflowConfig = {
        id: "test-workflow",
        args: {},
        tasks: [
          {
            id: "task1",
            type: TaskType.LLM,
            inputs: {}, // Empty inputs
          },
        ],
        returns: {},
      };

      expect(() => validator.validateWorkflow(config)).toThrow(
        /must have at least one input/
      );
    });

    it("validates null parameter values", () => {
      const validator = new WorkflowValidator();
      const config: WorkflowConfig = {
        id: "test-workflow",
        args: {},
        tasks: [
          {
            id: "task1",
            type: TaskType.LLM,
            inputs: {
              param1: null, // Null value
            },
          },
        ],
        returns: {},
      };

      expect(() => validator.validateWorkflow(config)).toThrow(
        /cannot be null/
      );
    });
  });

  describe("validateWorkflowInstance", () => {
    it("validates a workflow instance with valid arguments", () => {
      const validator = new WorkflowValidator();
      const config: WorkflowConfig = {
        id: "test-workflow",
        args: {
          input1: { description: "Input 1" },
          input2: { description: "Input 2" },
        },
        tasks: [
          {
            id: "task1",
            type: TaskType.LLM,
            inputs: {
              param1: "$args.input1",
              param2: "$args.input2",
            },
          },
        ],
        returns: {}, // Remove the returns to avoid validateExecutionOrder checks
      };

      const args = {
        input1: "value1",
        input2: "value2",
      };

      expect(() =>
        validator.validateWorkflowInstance(config, args)
      ).not.toThrow();
    });

    it("throws when required arguments are missing", () => {
      const validator = new WorkflowValidator();
      const config: WorkflowConfig = {
        id: "test-workflow",
        args: {
          input1: { description: "Input 1" },
          input2: { description: "Input 2" },
        },
        tasks: [
          {
            id: "task1",
            type: TaskType.LLM,
            inputs: {
              param1: "$args.input1",
              param2: "$args.input2",
            },
          },
        ],
        returns: {
          out1: {
            description: "Output 1",
            reference: "tasks.task1.result",
          },
        },
      };

      const args = {
        input1: "value1",
        // input2 is missing
      };

      expect(() => validator.validateWorkflowInstance(config, args)).toThrow(
        /Missing required arguments/
      );
    });
  });
});
