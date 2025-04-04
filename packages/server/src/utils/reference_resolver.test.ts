import {
  isReference,
  extractReferencePath,
  handleEscapedDollarSigns,
  resolveNewReference,
  resolveReference,
  ExecutionContext,
  resolveStringInput,
  resolveInput,
  resolveInputs,
} from "./reference_resolver";

// Mock the logger to prevent log output during tests
jest.mock("../lib/logger", () => ({
  __esModule: true,
  default: {
    child: jest.fn(() => ({
      debug: jest.fn(),
      info: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
    })),
  },
}));

describe("Reference Resolver", () => {
  describe("isReference", () => {
    it("should identify $ references", () => {
      expect(isReference("$args.query")).toBe(true);
      expect(isReference("$tasks.search.results")).toBe(true);
    });

    it("should return false for non-references", () => {
      expect(isReference("args.query")).toBe(false);
      expect(isReference("Hello world")).toBe(false);
      expect(isReference(123 as any)).toBe(false);
      expect(isReference(null)).toBe(false);
      expect(isReference(undefined)).toBe(false);
      expect(isReference({ key: "value" } as any)).toBe(false);
    });

    it("should handle escaped dollar signs", () => {
      expect(isReference("$not.a.reference")).toBe(true);
      expect(isReference("Not a $reference")).toBe(false);
    });
  });

  describe("extractReferencePath", () => {
    it("should extract reference path from $ format", () => {
      expect(extractReferencePath("$args.query")).toBe("args.query");
      expect(extractReferencePath("$tasks.search.results")).toBe(
        "tasks.search.results"
      );
    });

    it("should extract nested reference paths", () => {
      expect(extractReferencePath("$tasks.process.data.items.0")).toBe(
        "tasks.process.data.items.0"
      );
    });

    it("should throw error for invalid references", () => {
      expect(() => extractReferencePath("not.a.reference")).toThrow();
      expect(() => extractReferencePath("non$reference")).toThrow();
    });
  });

  describe("handleEscapedDollarSigns", () => {
    it("should convert escaped $ to $ in string", () => {
      expect(handleEscapedDollarSigns("\\$price")).toBe("$price");
      expect(handleEscapedDollarSigns("The price is \\$5")).toBe(
        "The price is $5"
      );
      expect(handleEscapedDollarSigns("\\$first and \\$second")).toBe(
        "$first and $second"
      );
    });

    it("should handle strings without escaped dollar signs", () => {
      expect(handleEscapedDollarSigns("regular text")).toBe("regular text");
      expect(handleEscapedDollarSigns("$reference")).toBe("$reference");
      expect(handleEscapedDollarSigns("$$not.escaped")).toBe("$$not.escaped");
    });

    it("should handle non-string values", () => {
      expect(handleEscapedDollarSigns(123)).toBe(123);
      expect(handleEscapedDollarSigns(null)).toBe(null);
      expect(handleEscapedDollarSigns(undefined)).toBe(undefined);
      const obj = { key: "value" };
      expect(handleEscapedDollarSigns(obj)).toBe(obj);
    });
  });

  describe("resolveNewReference", () => {
    it("should resolve references in context", () => {
      const context: ExecutionContext = {
        args: {
          query: "test query",
          options: { limit: 5 },
        },
        taskOutputs: new Map([
          [
            "search",
            {
              results: ["result1", "result2"],
              metadata: { count: 2 },
            },
          ],
        ]),
      };

      expect(resolveNewReference("$args.query", context)).toBe("test query");
      expect(resolveNewReference("$args.options.limit", context)).toBe(5);
      expect(resolveNewReference("$tasks.search.results", context)).toEqual([
        "result1",
        "result2",
      ]);
      expect(resolveNewReference("$tasks.search.metadata.count", context)).toBe(
        2
      );
    });

    it("should return non-reference values as is", () => {
      const context: ExecutionContext = {
        args: { value: "test" },
        taskOutputs: new Map(),
      };
      expect(resolveNewReference("literal value", context)).toBe(
        "literal value"
      );
      expect(resolveNewReference("42", context)).toBe("42");
      expect(resolveNewReference("true", context)).toBe("true");
    });

    it("should handle escaped dollar signs", () => {
      const context: ExecutionContext = {
        args: { price: 100 },
        taskOutputs: new Map(),
      };
      expect(resolveNewReference("\\$price", context)).toBe("$price");
    });
  });

  describe("resolveReference", () => {
    it("should resolve reference paths in context", () => {
      const context: ExecutionContext = {
        args: {
          query: "test query",
          options: { limit: 5 },
        },
        taskOutputs: new Map([
          [
            "search",
            {
              results: ["result1", "result2"],
              metadata: { count: 2 },
            },
          ],
        ]),
      };

      expect(resolveReference("args.query", context)).toBe("test query");
      expect(resolveReference("args.options.limit", context)).toBe(5);
      expect(resolveReference("tasks.search.results", context)).toEqual([
        "result1",
        "result2",
      ]);
      expect(resolveReference("tasks.search.metadata.count", context)).toBe(2);
    });

    it("should return undefined for unknown references", () => {
      const context: ExecutionContext = {
        args: { value: "test" },
        taskOutputs: new Map(),
      };
      expect(resolveReference("args.unknown", context)).toBeUndefined();
      expect(resolveReference("tasks.unknown", context)).toBeUndefined();
    });
  });

  describe("resolveStringInput", () => {
    it("should resolve string references correctly", () => {
      const context: ExecutionContext = {
        args: { testValue: "hello world" },
        taskOutputs: new Map(),
      };

      expect(
        resolveStringInput("testParam", "$args.testValue", context, "test-task")
      ).toBe("hello world");
    });

    it("should handle escaped dollar signs", () => {
      const context: ExecutionContext = {
        args: {},
        taskOutputs: new Map(),
      };

      expect(
        resolveStringInput(
          "escapedParam",
          "\\$not.a.reference",
          context,
          "test-task"
        )
      ).toBe("$not.a.reference");
    });

    it("should throw error when a reference cannot be resolved", () => {
      const context: ExecutionContext = {
        args: {},
        taskOutputs: new Map(),
      };

      expect(() =>
        resolveStringInput(
          "missingParam",
          "$tasks.missing.value",
          context,
          "test-task"
        )
      ).toThrow(
        `Reference "$tasks.missing.value" could not be resolved for task test-task, parameter "missingParam"`
      );
    });

    it("should return an empty array when a FOR_EACH 'items' parameter references a deep property that doesn't exist", () => {
      const context: ExecutionContext = {
        args: {},
        taskOutputs: new Map([
          [
            "llm-task",
            {
              generatedContent: {
                // Notice search-queries is missing
                otherProperty: "some value",
              },
            },
          ],
        ]),
      };

      // The 'items' parameter referencing a deep property that doesn't exist
      const result = resolveStringInput(
        "items",
        "$tasks.llm-task.generatedContent.search-queries",
        context,
        "for-each-task"
      );

      // Should return an empty array instead of throwing
      expect(result).toEqual([]);
    });

    it("should still throw when a deep property doesn't exist for non-items parameters", () => {
      const context: ExecutionContext = {
        args: {},
        taskOutputs: new Map([
          [
            "llm-task",
            {
              generatedContent: {
                otherProperty: "some value",
              },
            },
          ],
        ]),
      };

      // A parameter other than 'items' referencing a deep property that doesn't exist
      expect(() =>
        resolveStringInput(
          "someOtherParam",
          "$tasks.llm-task.generatedContent.search-queries",
          context,
          "some-task"
        )
      ).toThrow(
        `Reference "$tasks.llm-task.generatedContent.search-queries" could not be resolved for task some-task, parameter "someOtherParam"`
      );
    });

    it("should still throw when the first-level property doesn't exist", () => {
      const context: ExecutionContext = {
        args: {},
        taskOutputs: new Map([
          [
            "llm-task",
            {
              // generatedContent doesn't exist
              otherOutput: "some output",
            },
          ],
        ]),
      };

      // Even for 'items' parameter, we should throw if first-level property is missing
      expect(() =>
        resolveStringInput(
          "items",
          "$tasks.llm-task.generatedContent.search-queries",
          context,
          "for-each-task"
        )
      ).toThrow(
        `Reference "$tasks.llm-task.generatedContent.search-queries" could not be resolved for task for-each-task, parameter "items"`
      );
    });

    it("should still throw when the task doesn't exist", () => {
      const context: ExecutionContext = {
        args: {},
        taskOutputs: new Map(),
      };

      // The referenced task doesn't exist at all
      expect(() =>
        resolveStringInput(
          "items",
          "$tasks.non-existent-task.generatedContent.search-queries",
          context,
          "for-each-task"
        )
      ).toThrow(
        `Reference "$tasks.non-existent-task.generatedContent.search-queries" could not be resolved for task for-each-task, parameter "items"`
      );
    });
  });

  describe("resolveInput", () => {
    it("should resolve string inputs", () => {
      const context: ExecutionContext = {
        args: { testValue: "hello world" },
        taskOutputs: new Map(),
      };

      expect(
        resolveInput("testParam", "$args.testValue", context, "test-task")
      ).toBe("hello world");
    });

    it("should resolve array inputs", () => {
      const context: ExecutionContext = {
        args: { val1: "first", val2: "second" },
        taskOutputs: new Map([["task1", { result: "task result" }]]),
      };

      expect(
        resolveInput(
          "arrayParam",
          ["$args.val1", "$tasks.task1.result", "literal"],
          context,
          "test-task"
        )
      ).toEqual(["first", "task result", "literal"]);
    });

    it("should resolve nested object inputs", () => {
      const context: ExecutionContext = {
        args: { val1: "first", val2: "second" },
        taskOutputs: new Map(),
      };

      const input = {
        level1: "$args.val1",
        level2: {
          nested: "$args.val2",
          literal: "unchanged",
        },
      };

      expect(resolveInput("objParam", input, context, "test-task")).toEqual({
        level1: "first",
        level2: {
          nested: "second",
          literal: "unchanged",
        },
      });
    });

    it("should skip specific keys when requested", () => {
      const context: ExecutionContext = {
        args: { val: "resolved" },
        taskOutputs: new Map(),
      };

      const skipKeys = new Set(["skipMe"]);
      const input = {
        innerRef: "$args.val",
      };

      // When the parameter name matches a skipped key
      expect(
        resolveInput("skipMe", input, context, "test-task", skipKeys)
      ).toBe(input);

      // When the parameter name doesn't match a skipped key
      expect(
        resolveInput("normalParam", input, context, "test-task", skipKeys)
      ).toEqual({ innerRef: "resolved" });
    });
  });

  describe("resolveInputs", () => {
    it("should resolve all inputs in a task inputs object", () => {
      const context: ExecutionContext = {
        args: { val1: "first", val2: "second" },
        taskOutputs: new Map([["task1", { result: "task result" }]]),
      };

      const inputs = {
        param1: "$args.val1",
        param2: ["$args.val2", "$tasks.task1.result"],
        param3: {
          nested: "$args.val1",
        },
      };

      expect(resolveInputs(inputs, context, "test-task")).toEqual({
        param1: "first",
        param2: ["second", "task result"],
        param3: {
          nested: "first",
        },
      });
    });

    it("should skip resolving the workflowConfig parameter by default", () => {
      const context: ExecutionContext = {
        args: { val: "resolved" },
        taskOutputs: new Map(),
      };

      const workflowConfig = {
        id: "workflow",
        tasks: [
          {
            id: "inner-task",
            inputs: {
              param: "$args.someInput", // This would be resolved in workflow context, not outer context
            },
          },
        ],
      };

      const inputs = {
        workflowConfig,
        normalParam: "$args.val",
      };

      const resolved = resolveInputs(inputs, context, "test-task");

      expect(resolved.workflowConfig).toBe(workflowConfig);
      expect(resolved.normalParam).toBe("resolved");
    });

    it("should allow specifying custom keys to skip", () => {
      const context: ExecutionContext = {
        args: { val: "resolved" },
        taskOutputs: new Map(),
      };

      const inputs = {
        customConfig: {
          inner: "$args.val", // Should not be resolved if customConfig is skipped
        },
        normalParam: "$args.val", // Should be resolved
      };

      const customSkipKeys = new Set(["customConfig"]);
      const resolved = resolveInputs(
        inputs,
        context,
        "test-task",
        customSkipKeys
      );

      expect(resolved.customConfig).toBe(inputs.customConfig);
      expect(resolved.normalParam).toBe("resolved");
    });
  });
});
