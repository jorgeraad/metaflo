import { TaskInputs } from "../../../shared/types";
import logger from "../lib/logger";

// Create a module-level logger for the reference resolver
const referenceLogger = logger.child({ component: "ReferenceResolver" });

/**
 * Checks if a value is a reference (starts with $)
 * @param value Value to check
 * @returns True if the value is a reference string
 */
export function isReference(value: any): boolean {
  return typeof value === "string" && value.startsWith("$");
}

/**
 * Extracts the reference path from a reference string
 * @param reference Reference string starting with $
 * @returns The path without the $ prefix
 */
export function extractReferencePath(reference: string): string {
  if (!isReference(reference)) {
    throw new Error(`Not a valid reference: ${reference}`);
  }
  return reference.substring(1);
}

/**
 * Handles escaped dollar signs in strings
 * @param value String value that might contain escaped $ signs
 * @returns String with escaped $ signs converted to regular $ signs
 */
export function handleEscapedDollarSigns(value: any): any {
  if (typeof value === "string") {
    return value.replace(/\\\$/g, "$");
  }
  return value;
}

/**
 * Parses a reference string into scope and path components
 * @param reference String in format "scope.path.to.value"
 * @returns Object with scope and path array
 */
export function parseReference(reference: string): {
  scope: string;
  path: string[];
} {
  const [scope, ...pathParts] = reference.split(".");
  return { scope, path: pathParts };
}

/**
 * Resolves a path within an object using array of path segments
 * @param obj Object to traverse
 * @param path Array of path segments
 * @returns Value at the path or undefined if path is invalid
 */
export function resolvePath(obj: any, path: string[]): any {
  return path.reduce(
    (current, part) =>
      current && typeof current === "object" ? current[part] : undefined,
    obj
  );
}

/**
 * Validates that a reference string matches the expected format
 * @param reference Reference string to validate
 * @returns True if the reference is valid
 */
export function validateReference(reference: string): boolean {
  return /^(args|tasks)\.[a-zA-Z0-9_]+(\.[a-zA-Z0-9_]+)*$/.test(reference);
}

/**
 * Execution context for resolving references during workflow execution
 */
export interface ExecutionContext {
  /**
   * Workflow input arguments
   */
  args: Record<string, any>;

  /**
   * Task outputs mapped by task ID
   */
  taskOutputs: Map<string, Record<string, any>>;
}

/**
 * Resolves a reference in the new $ format
 * @param reference Reference string with $ prefix (e.g., "$args.query" or "$tasks.search.results")
 * @param context Execution context containing args and task outputs
 * @returns Resolved value or undefined if reference cannot be resolved
 */
export function resolveNewReference(
  reference: string,
  context: ExecutionContext
): any {
  if (!isReference(reference)) {
    return handleEscapedDollarSigns(reference);
  }

  // TODO: Remove this once we consolidate all reference handling
  // Just return $item and $index references, which are handled by the FOR_EACH task
  if (reference === "$item" || reference === "$index") {
    return reference;
  }

  const path = extractReferencePath(reference);
  return resolveReference(path, context);
}

/**
 * Resolves a reference within an execution context
 * @param reference Reference string (e.g., "args.query" or "tasks.search.results")
 * @param context Execution context containing args and task outputs
 * @returns Resolved value or undefined if reference cannot be resolved
 */
export function resolveReference(
  reference: string,
  context: ExecutionContext
): any {
  const { scope, path } = parseReference(reference);

  if (scope === "args") {
    return resolvePath(context.args, path);
  } else if (scope === "tasks") {
    const [taskId, ...outputPath] = path;
    const taskOutput = context.taskOutputs.get(taskId);
    if (!taskOutput) return undefined;
    return resolvePath(taskOutput, outputPath);
  }

  return undefined;
}

/**
 * Resolves string references or returns the original string with escape handling
 * @param paramName Name of the parameter (for error messages)
 * @param paramInput String input that might contain references
 * @param context Execution context
 * @param taskId ID of the task (for error messages)
 * @returns Resolved value or throws an error if reference can't be resolved
 */
export function resolveStringInput(
  paramName: string,
  paramInput: string,
  context: ExecutionContext,
  taskId: string
): any {
  if (isReference(paramInput)) {
    const refPath = extractReferencePath(paramInput);
    const resolvedValue = resolveNewReference(paramInput, context);

    // Handle special cases for specific task types and parameters
    if (resolvedValue === undefined) {
      const { scope, path } = parseReference(refPath);

      // Special handling for the 'items' parameter in FOR_EACH tasks
      // When a deep property doesn't exist, return an empty array
      if (paramName === "items" && scope === "tasks") {
        const referencedTaskId = path[0];
        const taskOutput = context.taskOutputs.get(referencedTaskId);

        // If the task output exists and we're trying to access a deeper property
        if (taskOutput && path.length > 1) {
          // Check if the first-level property exists
          const firstLevelProp = path[1];
          if (taskOutput[firstLevelProp] !== undefined) {
            referenceLogger.warn(
              { reference: paramInput, taskId },
              `Deep reference '${paramInput}' not found, defaulting to empty array for FOR_EACH task`
            );
            return [];
          }
        }
      }

      // For other cases, still throw the error to maintain backward compatibility
      throw new Error(
        `Reference "${paramInput}" could not be resolved for task ${taskId}, parameter "${paramName}"`
      );
    }
    return resolvedValue;
  }
  return handleEscapedDollarSigns(paramInput);
}

/**
 * Recursively resolves references in any value (string, array, object)
 * @param paramName Name of the parameter (for error messages)
 * @param paramInput Input value that might contain references
 * @param context Execution context
 * @param taskId ID of the task (for error messages)
 * @param skipKeys Optional set of top-level keys to skip resolving
 * @returns Resolved value with all references replaced
 */
export function resolveInput(
  paramName: string,
  paramInput: any,
  context: ExecutionContext,
  taskId: string,
  skipKeys: Set<string> = new Set()
): any {
  // Handle string inputs (potential references)
  if (typeof paramInput === "string") {
    return resolveStringInput(paramName, paramInput, context, taskId);
  }
  // Handle arrays
  else if (Array.isArray(paramInput)) {
    return paramInput.map((item, index) =>
      resolveInput(`${paramName}[${index}]`, item, context, taskId)
    );
  }
  // Handle objects
  else if (paramInput !== null && typeof paramInput === "object") {
    // Skip resolving specific top-level keys if specified
    if (skipKeys.has(paramName)) {
      return paramInput;
    }

    const resolvedValue = {} as Record<string, any>;
    for (const [key, value] of Object.entries(paramInput)) {
      resolvedValue[key] = resolveInput(key, value, context, taskId, skipKeys);
    }
    return resolvedValue;
  }
  // For other primitives (number, boolean, null, undefined), return as is
  return paramInput;
}

/**
 * Resolves all input parameters in a task inputs object
 * @param inputs Input parameters object
 * @param context Execution context
 * @param taskId ID of the task
 * @param skipKeys Optional set of keys to skip resolving
 * @returns Object with all references resolved
 */
export function resolveInputs(
  inputs: Record<string, any>,
  context: ExecutionContext,
  taskId: string,
  skipKeys: Set<string> = new Set(["workflowConfig"])
): Record<string, any> {
  const resolvedInputs = {} as Record<string, any>;

  for (const [paramName, paramInput] of Object.entries(inputs)) {
    resolvedInputs[paramName] = resolveInput(
      paramName,
      paramInput,
      context,
      taskId,
      skipKeys
    );
  }

  return resolvedInputs;
}

/**
 * Extracts all task IDs referenced in a parameter input object
 * @param inputs Task input parameters
 * @returns Set of task IDs referenced
 */
export function extractTaskDependencies(
  inputs: Record<string, any>
): Set<string> {
  const dependencies = new Set<string>();

  // Helper function to recursively extract references
  const extractReferences = (value: any) => {
    // Handle string references
    if (typeof value === "string" && isReference(value)) {
      const path = extractReferencePath(value);
      const { scope, path: pathParts } = parseReference(path);
      if (scope === "tasks") {
        dependencies.add(pathParts[0]); // First part after 'tasks.' is the task ID
      }
      return;
    }

    // Handle arrays
    if (Array.isArray(value)) {
      value.forEach((item) => extractReferences(item));
      return;
    }

    // Handle objects (recursively)
    if (typeof value === "object" && value !== null) {
      Object.values(value).forEach((item) => extractReferences(item));
      return;
    }
  };

  // Process all inputs
  for (const [_, value] of Object.entries(inputs)) {
    extractReferences(value);
  }

  referenceLogger.debug(
    { dependencies: Array.from(dependencies) },
    "Extracted dependencies"
  );
  return dependencies;
}
