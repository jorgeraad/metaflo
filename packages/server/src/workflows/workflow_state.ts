import { TaskType, TaskStatus } from "../../../shared/types";
import { Task } from "../tasks/task";
import { ExecutionContext, extractTaskDependencies, resolveReference } from "../utils/reference_resolver";
import { WorkflowConfig } from "../../../shared/types";
import { WorkflowValidationError, WorkflowExecutionError } from "../errors";

/**
 * Represents the state of a workflow during execution.
 * Uses reference-based parameters for task dependencies.
 */
export class WorkflowState {
  // Task collections for tracking execution state
  private pendingTasks = new Map<string, Task<any, any>>();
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
   * @param config Workflow configuration (can be legacy or new format)
   * @param tasks Array of task instances
   * @param workflowRunId Unique ID for this workflow run
   */
  constructor(
    readonly config: any, // Accept either WorkflowConfig or WorkflowConfigNew
    private tasks: Task<any, any>[],
    public readonly workflowRunId: string
  ) {
    // Initialize task maps
    for (const task of tasks) {
      this.pendingTasks.set(task.context.taskRunId, task);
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
   * @param inputs Object containing workflow arguments
   */
  setInputs(inputs: Record<string, any>): void {
    // Only support object inputs (reference-based format)
    this.workflowArgs = { ...inputs };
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
      // Find the full task run ID for this task ID
      const fullTaskId = Array.from(this.pendingTasks.keys())
        .find(id => this.pendingTasks.get(id)?.id === depTaskId);
        
      // If any dependency is not completed, task is not ready
      if (fullTaskId && !this.completedTasks.has(fullTaskId)) {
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
   * Completes a task and stores its outputs
   * @param taskId ID of the completed task
   * @param outputs Object or array containing task output values
   */
  completeTask(taskId: string, outputs: any[] | Record<string, any>): void {
    if (!this.runningTasks.has(taskId)) {
      throw new Error(`Task ${taskId} is not running`);
    }
    
    const task = this.pendingTasks.get(taskId);
    if (!task) {
      throw new Error(`Task ${taskId} not found`);
    }
    
    // Convert array outputs to record if necessary
    let outputRecord: Record<string, any>;
    
    if (Array.isArray(outputs)) {
      // Handle array outputs (legacy format)
      outputRecord = {};
      outputs.forEach((output, index) => {
        // For the new task interface, we don't have direct access to outputs mapping
        // We'll use index as key if we can't determine the parameter name
        const paramName = `output_${index}`;
        outputRecord[paramName] = output.value;
      });
    } else {
      // Handle direct object outputs (new format)
      outputRecord = outputs as Record<string, any>;
    }
    
    // Store task outputs for reference resolution
    this.taskOutputs.set(task.id, outputRecord);
    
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
  failTask(taskId: string, reason: string | Error): void {
    if (this.runningTasks.has(taskId)) {
      this.runningTasks.delete(taskId);
    } else if (this.pendingTasks.has(taskId)) {
      this.pendingTasks.delete(taskId);
    }
    
    this.readyTasks.delete(taskId);
    this.failedTasks.add(taskId);
    this.failureReasons.set(taskId, reason instanceof Error ? reason.message : reason);
  }
  
  /**
   * Finds tasks that are ready to run
   * @returns Array of ready tasks
   */
  findReadyTasks(): Task<any, any>[] {
    const readyTasks: Task<any, any>[] = [];
    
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
  getStatus(): TaskStatus {
    if (this.hasFailedTasks()) {
      return TaskStatus.FAILED;
    }
    if (this.isComplete()) {
      return TaskStatus.COMPLETED;
    }
    if (this.hasRunningTasks() || this.readyTasks.size > 0) {
      return TaskStatus.RUNNING;
    }
    return TaskStatus.PENDING;
  }
  
  /**
   * Gets all tasks in the workflow
   * @returns Array of all task instances
   */
  getTasks(): Task<any, any>[] {
    return [...this.tasks];
  }
  
  /**
   * Gets a specific task by ID
   * @param taskRunId Task run ID to find
   * @returns The task or undefined if not found
   */
  getTask(taskRunId: string): Task<any, any> | undefined {
    return Array.from(this.pendingTasks.values()).find(
      task => task.context.taskRunId === taskRunId
    );
  }
  
  /**
   * Gets the workflow outputs based on return mappings
   * @returns Object containing output values
   */
  getOutputs(): Record<string, any> {
    const outputs: Record<string, any> = {};
    
    // For new format workflows, outputs are defined with reference strings
    if (this.config.returns) {
      for (const [returnName, returnMapping] of Object.entries(this.config.returns)) {
        if (returnMapping.reference) {
          // Resolve the reference string
          const returnValue = this.resolveReference(returnMapping.reference);
          
          if (returnValue === undefined) {
            throw new WorkflowExecutionError(
              `Unable to resolve return value for "${returnName}" with reference "${returnMapping.reference}"`
            );
          }
          
          outputs[returnName] = returnValue;
        }
      }
      return outputs;
    }
    
    // Legacy support for older format workflows
    for (const [returnName, returnMapping] of Object.entries(this.config.outputs || {})) {
      // Try to resolve using the taskOutputs map
      const taskId = Array.from(this.taskOutputs.keys()).find(
        taskId => this.taskOutputs.get(taskId)?.[returnMapping.parameterName] !== undefined
      );
      
      let returnValue: any;
      if (taskId) {
        returnValue = this.taskOutputs.get(taskId)?.[returnMapping.parameterName];
      } else if (returnMapping.valueId) {
        // Try to resolve using the valueId
        returnValue = this.resolveReference(`tasks.${returnMapping.valueId}`);
      }
      
      if (returnValue === undefined) {
        throw new WorkflowExecutionError(
          `Unable to resolve return value for "${returnName}"`
        );
      }
      
      outputs[returnName] = returnValue;
    }
    
    return outputs;
  }
  
  /**
   * Reset workflow state for a new run
   */
  reset(): void {
    // Reset execution state collections
    this.taskDependencies.clear();
    this.readyTasks.clear();
    this.runningTasks.clear();
    this.completedTasks.clear();
    this.failedTasks.clear();
    this.failureReasons.clear();
    
    // Clear outputs but keep arguments
    this.taskOutputs.clear();
    
    // Reinitialize pending tasks
    this.pendingTasks.clear();
    for (const task of this.tasks) {
      this.pendingTasks.set(task.context.taskRunId, task);
    }
  }
}