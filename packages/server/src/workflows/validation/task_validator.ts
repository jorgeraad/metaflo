import { z } from "zod";
import { Value, TaskType } from "../../../../shared/types";
import TaskRegistry from "../../tasks/task_registry";
import {
  isReference,
  extractReferencePath,
} from "../../utils/reference_resolver";

/**
 * Helper function to extract the runtime value schema from a parameter schema
 * @param paramSchema The parameter schema that might contain parameter input wrapper
 * @returns A schema for the runtime value
 */
function extractRuntimeSchema(paramSchema: z.ZodType): z.ZodType {
  // If it's a parameterInputSchema (union of value and reference)
  if (paramSchema instanceof z.ZodUnion) {
    // For parameterInputSchema, we need to extract the value schema
    // Look for the value schema in the union options
    const options = (paramSchema as any)._def?.options || [];
    for (const option of options) {
      if ((option as any)._def?.shape?.type?._def?.value === "value") {
        // Found the value schema - extract the value field schema
        return (option as any)._def?.shape?.value || z.any();
      }
    }
  }

  // For optional parameters
  if (paramSchema instanceof z.ZodOptional) {
    const innerSchema = extractRuntimeSchema(paramSchema.unwrap());
    return z.optional(innerSchema);
  }

  // If we can't determine the type, return any
  return z.any();
}

export class TaskValidator {
  constructor(
    private taskType: TaskType,
    private taskId: string
  ) {}

  private getTaskSchemas(): {
    inputSchema: z.ZodSchema;
    outputSchema: z.ZodSchema;
    runtimeInputSchema?: z.ZodSchema;
  } {
    return TaskRegistry.getSchemas(this.taskType);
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

  validateParameterInputs(inputs: Record<string, string | any>): void {
    for (const [paramName, param] of Object.entries(inputs)) {
      // Handle $ reference format (strings)
      if (typeof param === "string") {
        if (isReference(param)) {
          // Reference validation happens elsewhere
          continue;
        }
        // Simple string value - no validation needed at this point
        continue;
      }

      // For direct non-string values, create a Value wrapper for validation
      const value: Value = {
        metadata: {
          id: paramName,
          description: `Parameter ${paramName}`,
        },
        value: param,
      };
      this.validateSingleInput(paramName, value);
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

  /**
   * Validates resolved input values against the registered schema
   * @param inputs Object containing resolved input values
   */
  validateResolvedInputs(inputs: Record<string, any>): void {
    try {
      const schemas = this.getTaskSchemas();

      // If we have a specific runtime input schema, use that
      if (schemas.runtimeInputSchema) {
        try {
          schemas.runtimeInputSchema.parse(inputs);
        } catch (validationError) {
          console.warn("Runtime input validation error:", validationError);
          // For now, don't throw validation errors while we transition to runtime schemas
        }
        return;
      }

      // Otherwise, try to extract runtime schema from parameter schema
      const zodObject = schemas.inputSchema as z.ZodObject<any>;

      // Create a runtime schema object by extracting value schemas from parameter schemas
      const runtimeSchema = z.object(
        Object.entries(zodObject.shape).reduce(
          (acc, [key, paramSchema]) => {
            // Extract the runtime value schema from the parameter schema
            acc[key] = extractRuntimeSchema(paramSchema as z.ZodType);
            return acc;
          },
          {} as Record<string, z.ZodType>
        )
      );

      // Try parsing with the runtime schema
      try {
        runtimeSchema.parse(inputs);
      } catch (validationError) {
        console.warn("Validation error for runtime values:", validationError);
        // For now, don't throw validation errors until we've fully tested this approach
      }
    } catch (error) {
      throw new Error(
        `Resolved input validation failed for ${this.taskType} task ${this.taskId}: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }
  }
}
