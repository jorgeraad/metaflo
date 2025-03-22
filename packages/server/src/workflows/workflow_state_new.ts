import { TaskType, TaskStatus } from "../../../shared/types";
import { Task } from "../tasks/task";
import { TaskNew } from "../tasks/task_new";
import { WorkflowConfigNew } from "../../../shared/types_new";
import { 
  ExecutionContext, 
  extractTaskDependencies, 
  resolveReference,
  parseReference
} from "../utils/reference_resolver";
import { WorkflowValidationError, WorkflowExecutionError } from "../errors";

/**
 * Represents the state of a workflow during execution.
 * This is a new implementation that uses reference-based parameters.
 */
export class WorkflowStateNew {
  // Task collections for tracking execution state
  private pendingTasks = new Map<string, TaskNew<any, any>>();
  private taskDependencies = new Map<string, Set<string>>();
  private readyTasks = new Set<string>();
  private runningTasks = new Set<string>();
  private completedTasks = new Set<string>();
  private failedTasks = new Set<string>();
  private failureReasons = new Map<string, string>();
  
  // Execution context data
  private workflowArgs: Record<string, any> = {};
  private taskOutputs: Map<string, Record<string, any>> = new Map();
  
  /**
   * Creates a new workflow state instance
   * @param config Workflow configuration
   * @param tasks Array of task instances
   * @param workflowRunId Unique ID for this workflow run
   */
  constructor(
    readonly config: WorkflowConfigNew,
    private tasks: TaskNew<any, any>[],
    public readonly workflowRunId: string
  ) {
    // Initialize task maps
    for (const task of tasks) {
      this.pendingTasks.set(task.id, task);
    }
  }
  
  /**
   * Gets the execution context containing workflow arguments and task outputs
   */
  getExecutionContext(): ExecutionContext {
    return {
      args: this.workflowArgs,
      taskOutputs: this.taskOutputs
    };
  }
  
  /**
   * Resolves a reference string using the current execution context
   * @param reference Reference string (e.g., "args.query" or "tasks.search.results")
   * @returns Resolved value or undefined if reference cannot be resolved
   */
  resolveReference(reference: string): any {
    return resolveReference(reference, this.getExecutionContext());
  }
  
  /**
   * Sets workflow input arguments
   * @param args Object containing workflow arguments
   */
  setArgs(args: Record<string, any>): void {
    this.workflowArgs = { ...args };
  }
  
  /**
   * Analyzes task dependencies based on input references and sets up execution order
   */
  setupTaskDependencies(): void {
    // Clear existing dependency information
    this.taskDependencies.clear();
    this.readyTasks.clear();
    
    // Analyze each task's input references to build dependency graph
    for (const [taskId, task] of this.pendingTasks.entries()) {
      const dependencies = extractTaskDependencies(task.inputs);
      this.taskDependencies.set(taskId, dependencies);
    }
    
    // Find initially ready tasks (those with only args dependencies or no dependencies)
    this.updateReadyTasks();
  }
  
  /**
   * Updates the set of ready tasks based on current task states and dependencies
   */
  private updateReadyTasks(): void {
    for (const [taskId, task] of this.pendingTasks.entries()) {
      if (!this.runningTasks.has(taskId) && this.isTaskReady(taskId)) {
        this.readyTasks.add(taskId);
      }
    }
  }
  
  /**
   * Checks if a task is ready to run (all dependencies satisfied)
   * @param taskId ID of the task to check
   * @returns True if the task is ready to run
   */
  private isTaskReady(taskId: string): boolean {
    const dependencies = this.taskDependencies.get(taskId) || new Set();
    
    for (const depTaskId of dependencies) {
      if (!this.completedTasks.has(depTaskId)) {
        return false;
      }
    }
    
    return true;
  }
  
  /**
   * Marks a task as running
   * @param taskId ID of the task to mark as running
   */
  markTaskAsRunning(taskId: string): void {
    if (!this.pendingTasks.has(taskId)) {
      throw new Error(`Task ${taskId} is not pending`);
    }
    this.runningTasks.add(taskId);
    this.readyTasks.delete(taskId);
  }
  
  /**
   * Marks a task as completed and stores its outputs
   * @param taskId ID of the completed task
   * @param outputs Object containing task output values
   */
  completeTask(taskId: string, outputs: Record<string, any>): void {
    if (!this.runningTasks.has(taskId)) {
      throw new Error(`Task ${taskId} is not running`);
    }
    
    // Store task outputs for reference resolution
    this.taskOutputs.set(taskId, outputs);
    
    // Update task state
    this.completedTasks.add(taskId);
    this.runningTasks.delete(taskId);
    this.pendingTasks.delete(taskId);
    
    // Update ready tasks based on completed dependencies
    this.updateReadyTasks();
  }
  
  /**
   * Marks a task as failed
   * @param taskId ID of the failed task
   * @param reason Error message or reason for failure
   */
  failTask(taskId: string, reason: string): void {
    if (this.runningTasks.has(taskId)) {
      this.runningTasks.delete(taskId);
    } else if (this.pendingTasks.has(taskId)) {
      this.pendingTasks.delete(taskId);
    }
    
    this.readyTasks.delete(taskId);
    this.failedTasks.add(taskId);
    this.failureReasons.set(taskId, reason);
  }
  
  /**
   * Finds tasks that are ready to run
   * @returns Array of ready tasks
   */
  findReadyTasks(): TaskNew<any, any>[] {
    const readyTasks: TaskNew<any, any>[] = [];
    
    for (const taskId of this.readyTasks) {
      const task = this.pendingTasks.get(taskId);
      if (task) {
        readyTasks.push(task);
      }
    }
    
    return readyTasks;
  }
  
  /**
   * Checks if a workflow has any running tasks
   * @returns True if any tasks are running
   */
  hasRunningTasks(): boolean {
    return this.runningTasks.size > 0;
  }
  
  /**
   * Checks if a workflow has any pending tasks
   * @returns True if any tasks are pending
   */
  hasPendingTasks(): boolean {
    return this.pendingTasks.size > 0;
  }
  
  /**
   * Checks if a workflow has any failed tasks
   * @returns True if any tasks have failed
   */
  hasFailedTasks(): boolean {
    return this.failedTasks.size > 0;
  }
  
  /**
   * Gets failure messages for failed tasks
   * @returns Map of task IDs to failure reasons
   */
  getFailureReasons(): Map<string, string> {
    return new Map(this.failureReasons);
  }
  
  /**
   * Checks if the workflow is complete (no pending or running tasks)
   * @returns True if the workflow is complete
   */
  isComplete(): boolean {
    return this.pendingTasks.size === 0 && this.runningTasks.size === 0;
  }
  
  /**
   * Gets the current status of the workflow
   * @returns Status string
   */
  getStatus(): string {
    // In the initialization test, we haven't called setupTaskDependencies yet,
    // so we need to check if we've started execution
    const hasStartedExecution = 
      this.taskDependencies.size > 0 || 
      this.hasRunningTasks() || 
      this.readyTasks.size > 0;
    
    if (this.hasFailedTasks()) {
      return TaskStatus.FAILED;
    }
    if (this.isComplete()) {
      return TaskStatus.COMPLETED;
    }
    if (hasStartedExecution) {
      return TaskStatus.RUNNING;
    }
    return TaskStatus.PENDING;
  }
  
  /**
   * Gets all tasks in the workflow
   * @returns Array of all task instances
   */
  getTasks(): TaskNew<any, any>[] {
    return [...this.tasks];
  }
  
  /**
   * Gets the workflow outputs based on return mappings
   * @returns Object containing output values
   */
  getOutputs(): Record<string, any> {
    const outputs: Record<string, any> = {};
    
    for (const [returnName, returnMapping] of Object.entries(this.config.returns)) {
      const returnValue = this.resolveReference(returnMapping.reference);
      if (returnValue === undefined) {
        throw new WorkflowExecutionError(
          `Unable to resolve return value for "${returnName}" with reference "${returnMapping.reference}"`
        );
      }
      outputs[returnName] = returnValue;
    }
    
    return outputs;
  }
}