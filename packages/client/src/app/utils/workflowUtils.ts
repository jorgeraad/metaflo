/**
 * Utilities for working with workflow configurations
 */

import { ParameterInput } from "../generated/graphql";

/**
 * Creates a value parameter with the specified value
 * @param value The value to be stored in the parameter
 * @returns A properly structured parameter value object
 */
export function createValueParameter(value: any): ParameterInput {
  return {
    type: 'value',
    value: value
  };
}

/**
 * Creates a reference parameter that points to the specified path
 * @param reference The reference string (e.g., "args.inputName" or "tasks.taskId.outputName")
 * @returns A properly structured parameter reference object
 */
export function createReferenceParameter(reference: string): ParameterInput {
  return {
    type: 'reference',
    reference: reference
  };
}

/**
 * Creates a properly formatted reference to a workflow argument
 * @param argName Name of the argument to reference
 * @returns A reference string pointing to the argument
 */
export function createArgReference(argName: string): string {
  return `args.${argName}`;
}

/**
 * Creates a properly formatted reference to a task output
 * @param taskId ID of the task
 * @param outputName Name of the output to reference (defaults to 'output')
 * @returns A reference string pointing to the task output
 */
export function createTaskOutputReference(taskId: string, outputName: string = 'output'): string {
  return `tasks.${taskId}.${outputName}`;
}

/**
 * Validates if a string is a properly formatted reference
 * @param reference The reference string to validate
 * @returns True if the reference is valid, false otherwise
 */
export function isValidReference(reference: string): boolean {
  return /^(args|tasks)\.[a-zA-Z0-9_]+(\.[a-zA-Z0-9_]+)*$/.test(reference);
}

/**
 * Creates an empty workflow configuration template
 * @param id Optional ID for the workflow
 * @returns A basic workflow configuration structure
 */
export function createEmptyWorkflowConfig(id?: string): Record<string, any> {
  return {
    id: id || `workflow_${Date.now()}`,
    args: {},
    tasks: [],
    returns: {}
  };
}

/**
 * Adds an argument definition to a workflow configuration
 * @param config The workflow configuration to modify
 * @param argName The name of the argument
 * @param description A description of the argument
 * @returns The updated workflow configuration
 */
export function addWorkflowArgument(
  config: Record<string, any>, 
  argName: string, 
  description: string
): Record<string, any> {
  return {
    ...config,
    args: {
      ...config.args,
      [argName]: { description }
    }
  };
}

/**
 * Adds a return mapping to a workflow configuration
 * @param config The workflow configuration to modify
 * @param returnName The name of the return value
 * @param reference The reference to the value to return
 * @param description A description of the return value
 * @returns The updated workflow configuration
 */
export function addWorkflowReturn(
  config: Record<string, any>,
  returnName: string,
  reference: string,
  description: string
): Record<string, any> {
  return {
    ...config,
    returns: {
      ...config.returns,
      [returnName]: { 
        reference,
        description 
      }
    }
  };
}

/**
 * Adds a task to a workflow configuration
 * @param config The workflow configuration to modify
 * @param taskId The ID of the task
 * @param taskType The type of task
 * @param inputs The task inputs
 * @returns The updated workflow configuration
 */
export function addWorkflowTask(
  config: Record<string, any>,
  taskId: string,
  taskType: string,
  inputs: Record<string, ParameterInput>
): Record<string, any> {
  return {
    ...config,
    tasks: [
      ...config.tasks,
      {
        id: taskId,
        type: taskType,
        inputs
      }
    ]
  };
}