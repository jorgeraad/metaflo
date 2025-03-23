import { z } from "zod";
import { Value, TaskType, ParameterInput, ParameterValue } from "../../../../shared/types";
import TaskRegistry from "../../tasks/task_registry";

export class TaskValidator {
  constructor(
    private taskType: TaskType,
    private taskId: string
  ) {}

  private getTaskSchemas(): {
    inputSchema: z.ZodSchema;
    outputSchema: z.ZodSchema;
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

  validateParameterInputs(inputs: Record<string, ParameterInput>): void {
    for (const [paramName, param] of Object.entries(inputs)) {
      // Only validate value parameters (static values)
      if (param.type === 'value') {
        const paramValue = (param as ParameterValue).value;
        const value: Value = {
          metadata: {
            id: paramName,
            description: `Parameter ${paramName}`,
          },
          value: paramValue,
        };
        this.validateSingleInput(paramName, value);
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