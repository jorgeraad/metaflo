import { z } from "zod";
import { Value, ParameterMapping } from "../../../shared/types";
import { taskSchemaMap } from "./task_schemas";

export class TaskValidator {
  constructor(private taskType: string, private taskId: string) {}

  private getTaskSchemas(): {
    inputSchema: z.ZodSchema;
    outputSchema: z.ZodSchema;
  } {
    const schemas = taskSchemaMap[this.taskType as keyof typeof taskSchemaMap];
    if (!schemas) {
      throw new Error(`No schemas found for task type: ${this.taskType}`);
    }
    return schemas;
  }

  validateSingleInput(parameterName: string, value: Value): void {
    const { inputSchema } = this.getTaskSchemas();

    try {
      // Create a partial input object with just this parameter
      const partialInput = {
        [parameterName]: value,
      };

      // Use shape to get the underlying object schema if available
      const shape = (inputSchema as any).shape;
      if (shape && shape[parameterName]) {
        shape[parameterName].parse(value);
      } else {
        // For undefined schema parameters, we'll skip validation
        console.log(
          `Skipping validation for unspecified parameter "${parameterName}" in ${this.taskType} task ${this.taskId}`
        );
      }
    } catch (error) {
      throw new Error(
        `Input validation failed for parameter "${parameterName}" in ${
          this.taskType
        } task ${this.taskId}: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }
  }

  validateStaticInputs(inputParameterMappings: ParameterMapping[]): void {
    for (const mapping of inputParameterMappings) {
      // Only validate mappings that have static values
      if ("value" in mapping && mapping.value !== undefined) {
        const value: Value = {
          metadata: {
            id: mapping.valueId,
            description: mapping.description,
          },
          value: mapping.value,
        };
        this.validateSingleInput(mapping.parameterName, value);
      }
    }
  }

  validateOutput(result: unknown): void {
    try {
      const { outputSchema } = this.getTaskSchemas();
      outputSchema.parse(result);
    } catch (error) {
      throw new Error(
        `Output validation failed for ${this.taskType} task ${this.taskId}: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }
  }
}
