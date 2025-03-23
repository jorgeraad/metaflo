import {
  isReference,
  extractReferencePath,
  handleEscapedDollarSigns,
  resolveNewReference,
  resolveReference,
  ExecutionContext,
} from "./reference_resolver";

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
});
