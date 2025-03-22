import {
  taskInputSchema,
  argDefinitionSchema,
  taskInputsSchema,
  returnMappingSchema,
} from "./reference_schema";
import { isReference } from "../../utils/reference_resolver";

describe("Reference Schema Validation", () => {
  describe("taskInputSchema", () => {
    it("should validate string inputs including references", () => {
      expect(() => taskInputSchema.parse("$args.query")).not.toThrow();
      expect(() =>
        taskInputSchema.parse("$tasks.search.results")
      ).not.toThrow();
      expect(() => taskInputSchema.parse("regular string value")).not.toThrow();
    });

    it("should validate various direct value types", () => {
      expect(() => taskInputSchema.parse(123)).not.toThrow();
      expect(() => taskInputSchema.parse(true)).not.toThrow();
      expect(() => taskInputSchema.parse(null)).not.toThrow();
      expect(() => taskInputSchema.parse({ nested: "object" })).not.toThrow();
      expect(() => taskInputSchema.parse([1, 2, 3])).not.toThrow();
    });
  });

  describe("argDefinitionSchema", () => {
    it("should validate correct argument definitions", () => {
      expect(() =>
        argDefinitionSchema.parse({ description: "This is a test argument" })
      ).not.toThrow();
    });

    it("should reject invalid argument definitions", () => {
      expect(() => argDefinitionSchema.parse({})).toThrow();
      expect(() => argDefinitionSchema.parse({ name: "test" })).toThrow();
      expect(() => argDefinitionSchema.parse({ description: 123 })).toThrow();
    });
  });

  describe("taskInputsSchema", () => {
    it("should validate correct task inputs with string references", () => {
      expect(() =>
        taskInputsSchema.parse({
          query: "$args.query",
          limit: 5,
          flag: true,
          data: { nested: "object" },
        })
      ).not.toThrow();
    });

    it("should validate empty input object", () => {
      expect(() => taskInputsSchema.parse({})).not.toThrow();
    });
  });

  describe("returnMappingSchema", () => {
    it("should validate correct return mappings", () => {
      expect(() =>
        returnMappingSchema.parse({
          description: "Search results",
          reference: "$tasks.search.results",
        })
      ).not.toThrow();
    });

    it("should reject references not starting with $", () => {
      expect(() =>
        returnMappingSchema.parse({
          description: "Invalid reference",
          reference: "tasks.search.results",
        })
      ).toThrow();
    });

    it("should reject invalid return mappings", () => {
      expect(() =>
        returnMappingSchema.parse({
          description: "Missing reference",
        })
      ).toThrow();

      expect(() =>
        returnMappingSchema.parse({
          reference: "$tasks.search.results",
        })
      ).toThrow();
    });
  });
});
