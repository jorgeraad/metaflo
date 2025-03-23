import { WorkflowStructureValidator } from "./workflow_structure_validator";
import { WorkflowValidationError } from "../../../../shared/errors";
import { WorkflowConfig, TaskConfig, TaskType } from "../../../../shared/types";
import { DependencyGraph } from "./dependency_graph";

describe("WorkflowStructureValidator", () => {
  describe("validateUniqueTaskIds", () => {
    it("passes with unique task IDs", () => {
      const validator = new WorkflowStructureValidator();
      const config: WorkflowConfig = {
        id: "test-workflow",
        args: {},
        tasks: [
          { id: "task1", type: TaskType.LLM, inputs: {} },
          { id: "task2", type: TaskType.LLM, inputs: {} },
        ],
        returns: {},
      };

      expect(() => validator.validateUniqueTaskIds(config)).not.toThrow();
    });

    it("throws error with duplicate task IDs", () => {
      const validator = new WorkflowStructureValidator();
      const config: WorkflowConfig = {
        id: "test-workflow",
        args: {},
        tasks: [
          { id: "task1", type: TaskType.LLM, inputs: {} },
          { id: "task1", type: TaskType.LLM, inputs: {} },
        ],
        returns: {},
      };

      expect(() => validator.validateUniqueTaskIds(config)).toThrow(
        /Duplicate task ID: task1/
      );
    });
  });

  describe("validateWorkflowStructure", () => {
    it("passes for linear task dependencies", () => {
      const validator = new WorkflowStructureValidator();
      const config: WorkflowConfig = {
        id: "test-workflow",
        args: {
          start: { description: "Start value" },
        },
        tasks: [
          {
            id: "task1",
            type: TaskType.LLM,
            inputs: {
              in: "$args.start",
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
            description: "Final output",
            reference: "tasks.task2.out",
          },
        },
      };

      expect(() => validator.validateWorkflowStructure(config)).not.toThrow();
    });

    it("throws on cyclic dependencies", () => {
      const validator = new WorkflowStructureValidator();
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
          output1: {
            description: "Output 1",
            reference: "tasks.task1.out",
          },
        },
      };

      expect(() => validator.validateWorkflowStructure(config)).toThrow(
        /Cyclic dependency detected/
      );
    });

    test("should validate a workflow with no tasks", () => {
      const validator = new WorkflowStructureValidator();
      const workflow: WorkflowConfig = {
        id: "empty-workflow",
        args: {},
        tasks: [],
        returns: {},
      };

      // This will not throw if valid
      expect(() => validator.validateWorkflowStructure(workflow)).not.toThrow();
    });
  });

  describe("validateReturnReferences", () => {
    it("passes with valid task references", () => {
      const validator = new WorkflowStructureValidator();
      const config: WorkflowConfig = {
        id: "test-workflow",
        args: {},
        tasks: [
          {
            id: "task1",
            type: TaskType.LLM,
            inputs: {},
          },
        ],
        returns: {
          output1: {
            description: "Valid output",
            reference: "tasks.task1.result",
          },
        },
      };

      expect(() => validator.validateReturnReferences(config)).not.toThrow();
    });

    it("throws with invalid task references", () => {
      const validator = new WorkflowStructureValidator();
      const config: WorkflowConfig = {
        id: "test-workflow",
        args: {},
        tasks: [],
        returns: {
          output1: {
            description: "Invalid output",
            reference: "tasks.nonexistent.result",
          },
        },
      };

      expect(() => validator.validateReturnReferences(config)).toThrow(
        WorkflowValidationError
      );
    });

    it("throws with direct value references", () => {
      const validator = new WorkflowStructureValidator();
      const config: WorkflowConfig = {
        id: "test-workflow",
        args: {},
        tasks: [],
        returns: {
          output1: {
            description: "Invalid reference type",
            reference: "not a reference",
          },
        },
      };

      expect(() => validator.validateReturnReferences(config)).toThrow(
        WorkflowValidationError
      );
    });
  });

  describe("validateExecutionOrder", () => {
    it("should validate tasks that can execute in parallel", () => {
      const validator = new WorkflowStructureValidator();

      const config: WorkflowConfig = {
        id: "test-workflow",
        args: {
          input: { description: "Input value" },
        },
        tasks: [
          {
            id: "task1",
            type: TaskType.LLM,
            inputs: {
              param: "$args.input",
            },
          },
          {
            id: "task2",
            type: TaskType.LLM,
            inputs: {
              param: "$args.input",
            },
          },
          {
            id: "task3",
            type: TaskType.LLM,
            inputs: {
              param1: "$tasks.task1.output",
              param2: "$tasks.task2.output",
            },
          },
        ],
        returns: {
          output: {
            description: "Final output",
            reference: "tasks.task3.output",
          },
        },
      };

      const args = { input: "test input" };

      expect(() =>
        validator.validateExecutionOrder(config, args)
      ).not.toThrow();
    });

    it("should detect invalid execution order", () => {
      const validator = new WorkflowStructureValidator();

      const config: WorkflowConfig = {
        id: "test-workflow",
        args: {},
        tasks: [
          {
            id: "task1",
            type: TaskType.LLM,
            inputs: {
              param: "$tasks.task2.output",
            },
          },
          {
            id: "task2",
            type: TaskType.LLM,
            inputs: {
              param: "$tasks.task1.output",
            },
          },
        ],
        returns: {
          output: {
            description: "Output",
            reference: "tasks.task1.output",
          },
        },
      };

      const args = {};

      expect(() => validator.validateExecutionOrder(config, args)).toThrow(
        WorkflowValidationError
      );
    });
  });
});
