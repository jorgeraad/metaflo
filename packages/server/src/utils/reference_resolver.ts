import { ParameterReference, ParameterValue, ParameterInput } from "../../../shared/types";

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
    (current, part) => current && typeof current === "object" ? current[part] : undefined,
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
 * Determines if a parameter is a reference or a value
 * @param param Parameter to check
 * @returns True if the parameter is a reference
 */
export function isParameterReference(param: ParameterInput): param is ParameterReference {
  return param.type === 'reference';
}

/**
 * Determines if a parameter is a static value
 * @param param Parameter to check
 * @returns True if the parameter is a static value
 */
export function isParameterValue(param: ParameterInput): param is ParameterValue {
  return param.type === 'value';
}

/**
 * Extracts all task IDs referenced in a parameter input object
 * @param inputs Task input parameters
 * @returns Set of task IDs referenced
 */
export function extractTaskDependencies(inputs: Record<string, ParameterInput>): Set<string> {
  const dependencies = new Set<string>();
  
  for (const input of Object.values(inputs)) {
    if (isParameterReference(input)) {
      const { scope, path } = parseReference(input.reference);
      if (scope === 'tasks') {
        dependencies.add(path[0]); // First part after 'tasks.' is the task ID
      }
    }
  }
  
  return dependencies;
}