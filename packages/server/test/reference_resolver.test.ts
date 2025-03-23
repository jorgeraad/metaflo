import { describe, it, expect } from "@jest/globals";
import {
  isReference,
  extractReferencePath,
  handleEscapedDollarSigns,
  resolveNewReference,
  resolveReference,
  ExecutionContext,
} from "../src/utils/reference_resolver";

describe("Reference Resolver", () => {
  describe("isReference", () => {
    it("should return true for strings starting with $", () => {
      expect(isReference("$args.value")).toBe(true);
      expect(isReference("$tasks.taskA.output")).toBe(true);
    });

    it("should return false for strings not starting with $", () => {
      expect(isReference("args.value")).toBe(false);
      expect(isReference("Hello world")).toBe(false);
    });

    it("should return false for non-string values", () => {
      expect(isReference(null)).toBe(false);
      expect(isReference(undefined)).toBe(false);
      expect(isReference(123)).toBe(false);
      expect(isReference({})).toBe(false);
      expect(isReference([])).toBe(false);
    });
  });

  describe("extractReferencePath", () => {
    it("should extract path from reference", () => {
      expect(extractReferencePath("$args.value")).toBe("args.value");
      expect(extractReferencePath("$tasks.taskA.output")).toBe(
        "tasks.taskA.output"
      );
    });

    it("should throw error for invalid references", () => {
      expect(() => extractReferencePath("args.value")).toThrow();
    });
  });

  describe("handleEscapedDollarSigns", () => {
    it("should convert escaped dollar signs to regular dollar signs", () => {
      expect(handleEscapedDollarSigns("\\$price")).toBe("$price");
      expect(handleEscapedDollarSigns("The cost is \\$10")).toBe(
        "The cost is $10"
      );
      expect(handleEscapedDollarSigns("\\$property.\\$value")).toBe(
        "$property.$value"
      );
    });

    it("should handle strings without escaped dollar signs", () => {
      expect(handleEscapedDollarSigns("Hello world")).toBe("Hello world");
    });

    it("should return non-string values as-is", () => {
      expect(handleEscapedDollarSigns(123)).toBe(123);
      expect(handleEscapedDollarSigns(null)).toBe(null);
      expect(handleEscapedDollarSigns(undefined)).toBe(undefined);

      const obj = { test: "value" };
      expect(handleEscapedDollarSigns(obj)).toBe(obj);
    });
  });

  describe("resolveNewReference", () => {
    it("should resolve reference to value in context", () => {
      const context: ExecutionContext = {
        args: { value: "test value" },
        taskOutputs: new Map([["taskA", { output: "task A output" }]]),
      };

      expect(resolveNewReference("$args.value", context)).toBe("test value");
      expect(resolveNewReference("$tasks.taskA.output", context)).toBe(
        "task A output"
      );
    });

    it("should handle non-reference strings by unescaping dollar signs", () => {
      const context: ExecutionContext = {
        args: {},
        taskOutputs: new Map(),
      };

      expect(resolveNewReference("Hello world", context)).toBe("Hello world");
      expect(resolveNewReference("\\$price", context)).toBe("$price");
    });
  });

  describe("resolveReference", () => {
    it("should resolve reference paths in context", () => {
      const context: ExecutionContext = {
        args: {
          value: "test value",
          nested: { prop: "nested value" },
        },
        taskOutputs: new Map([
          ["taskA", { output: "task A output", data: { result: 123 } }],
        ]),
      };

      expect(resolveReference("args.value", context)).toBe("test value");
      expect(resolveReference("args.nested.prop", context)).toBe(
        "nested value"
      );
      expect(resolveReference("tasks.taskA.output", context)).toBe(
        "task A output"
      );
      expect(resolveReference("tasks.taskA.data.result", context)).toBe(123);
    });

    it("should return undefined for unknown references", () => {
      const context: ExecutionContext = {
        args: { value: "test" },
        taskOutputs: new Map(),
      };

      expect(resolveReference("args.unknown", context)).toBeUndefined();
      expect(resolveReference("tasks.unknown.output", context)).toBeUndefined();
    });
  });
});
