import {
  TaskType,
  TaskStatus,
  ReturnMapping,
  WorkflowConfig,
} from "../../../shared/types";
import { Task } from "../tasks/task";
import {
  ExecutionContext,
  isReference,
  resolveReference,
  extractTaskDependencies,
  parseReference,
} from "../utils/reference_resolver";
import { WorkflowExecutionError } from "../errors";
import logger from "../lib/logger";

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

  // Create a component logger
  private logger = logger.child({ component: "WorkflowState" });

  /**
   * Creates a new workflow state instance
   * @param config Workflow configuration
   * @param tasks Array of task instances
   * @param workflowRunId Unique ID for this workflow run
   */
  constructor(
    readonly config: WorkflowConfig,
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
      taskOutputs: this.taskOutputs,
    };
  }

  /**
   * Resolves a reference to a task output or workflow input
   * @param reference Reference string in format ${taskId.outputKey} or ${args.inputKey}
   * @returns Resolved value or undefined if not found
   */
  resolveReference(reference: string): any {
    return resolveReference(reference, this.getExecutionContext());
  }

  /**
   * Sets workflow input arguments
   * @param inputs Object containing workflow input values
   */
  setInputs(inputs: Record<string, any>): void {
    this.workflowArgs = { ...inputs };
  }

  /**
   * Sets up dependencies between tasks based on reference analysis
   */
  setupTaskDependencies(): void {
    // Clear existing dependency information
    this.taskDependencies.clear();
    this.readyTasks.clear();

    // Create a map from task ID to task run ID for easier lookups
    const taskIdToRunId = new Map<string, string>();
    for (const [taskRunId, task] of this.pendingTasks.entries()) {
      taskIdToRunId.set(task.id, taskRunId);
    }

    // Log task ID mapping for debugging
    this.logger.debug(
      { taskIdMapping: Object.fromEntries(taskIdToRunId.entries()) },
      "Task ID to Run ID mapping"
    );

    // Analyze each task's input references to build dependency graph
    for (const [taskRunId, task] of this.pendingTasks.entries()) {
      this.logger.debug(
        { taskId: task.id, taskRunId },
        "Analyzing task dependencies"
      );

      const dependencyTaskIds = extractTaskDependencies(task.inputs);

      this.logger.debug(
        {
          taskId: task.id,
          taskRunId,
          dependencies: Array.from(dependencyTaskIds),
        },
        "Raw dependencies identified"
      );

      // Convert task IDs to task run IDs for tracking
      const dependencyRunIds = new Set<string>();
      for (const depTaskId of dependencyTaskIds) {
        const depRunId = taskIdToRunId.get(depTaskId);
        if (depRunId) {
          dependencyRunIds.add(depRunId);
        } else {
          this.logger.warn(
            { depTaskId, taskId: task.id, taskRunId },
            "Dependency task has no corresponding run ID"
          );
        }
      }

      this.taskDependencies.set(taskRunId, dependencyRunIds);

      this.logger.debug(
        {
          taskId: task.id,
          taskRunId,
          dependencies: Array.from(dependencyRunIds),
        },
        "Mapped task dependencies"
      );
    }

    // Find initially ready tasks (those with only args dependencies or no dependencies)
    this.updateReadyTasks();

    // Log ready tasks for debugging
    const readyTaskInfo = Array.from(this.readyTasks).map((runId) => {
      const task = this.pendingTasks.get(runId);
      return task ? `${task.id}` : runId;
    });

    this.logger.info(
      { readyTasks: readyTaskInfo, workflowRunId: this.workflowRunId },
      "Initially ready tasks identified"
    );
  }

  /**
   * Updates the set of ready tasks based on current task states and dependencies
   */
  private updateReadyTasks(): void {
    // Clear the ready tasks set
    this.readyTasks.clear();

    for (const [taskRunId, task] of this.pendingTasks.entries()) {
      if (!this.runningTasks.has(taskRunId) && this.isTaskReady(taskRunId)) {
        this.readyTasks.add(taskRunId);
        this.logger.debug(
          { taskId: task.id, taskRunId },
          "Task marked as ready"
        );
      } else {
        this.logger.debug({ taskId: task.id, taskRunId }, "Task not ready");
      }
    }
  }

  /**
   * Checks if a task is ready to run (all dependencies satisfied)
   * @param taskRunId ID of the task to check
   * @returns True if the task is ready to run
   */
  private isTaskReady(taskRunId: string): boolean {
    const dependencies = this.taskDependencies.get(taskRunId) || new Set();
    const taskId = this.pendingTasks.get(taskRunId)?.id;

    if (dependencies.size === 0) {
      this.logger.debug({ taskId, taskRunId }, "Task has no dependencies");
      return true;
    }

    // Check if all dependencies are completed
    for (const depRunId of dependencies) {
      if (!this.completedTasks.has(depRunId)) {
        const depTaskId = this.pendingTasks.get(depRunId)?.id;
        this.logger.debug(
          {
            taskId,
            taskRunId,
            dependencyTaskId: depTaskId,
            dependencyTaskRunId: depRunId,
          },
          "Task blocked by incomplete dependency"
        );
        return false;
      }
    }

    this.logger.debug({ taskId, taskRunId }, "All dependencies satisfied");
    return true;
  }

  /**
   * Marks a task as running
   * @param taskRunId ID of the task to mark as running
   */
  markTaskAsRunning(taskRunId: string): void {
    if (!this.pendingTasks.has(taskRunId)) {
      throw new Error(`Task ${taskRunId} is not pending`);
    }
    this.runningTasks.add(taskRunId);
    this.readyTasks.delete(taskRunId);
  }

  /**
   * Completes a task and stores its outputs
   * @param taskRunId ID of the completed task
   * @param outputs Object containing task output values
   */
  completeTask(taskRunId: string, outputs: Record<string, any>): void {
    if (!this.runningTasks.has(taskRunId)) {
      throw new Error(`Task ${taskRunId} is not running`);
    }

    const task = this.pendingTasks.get(taskRunId);
    if (!task) {
      throw new Error(`Task ${taskRunId} not found`);
    }

    this.logger.debug(
      { taskId: task.id, taskRunId, outputKeys: Object.keys(outputs) },
      "Completing task with outputs"
    );

    // Store task outputs for reference resolution
    this.taskOutputs.set(task.id, outputs);
    this.logger.debug({ taskId: task.id }, "Task outputs stored");

    // Update task state
    this.completedTasks.add(taskRunId);
    this.runningTasks.delete(taskRunId);
    this.pendingTasks.delete(taskRunId);

    this.logger.debug(
      { taskId: task.id, taskRunId, status: "COMPLETED" },
      "Task state updated"
    );

    // Update ready tasks based on completed dependencies
    this.updateReadyTasks();

    // Log the updated ready tasks
    const readyTaskInfo = Array.from(this.readyTasks).map((runId) => {
      const t = this.pendingTasks.get(runId);
      return t ? t.id : runId;
    });

    this.logger.debug(
      { readyTasks: readyTaskInfo, workflowRunId: this.workflowRunId },
      "Ready tasks updated after completion"
    );
  }

  /**
   * Marks a task as failed
   * @param taskRunId ID of the failed task
   * @param reason Error message or reason for failure
   */
  failTask(taskRunId: string, reason: string | Error): void {
    const task = this.pendingTasks.get(taskRunId) || { id: taskRunId };

    if (this.runningTasks.has(taskRunId)) {
      this.runningTasks.delete(taskRunId);
    } else if (this.pendingTasks.has(taskRunId)) {
      this.pendingTasks.delete(taskRunId);
    }

    this.readyTasks.delete(taskRunId);
    this.failedTasks.add(taskRunId);

    const errorMessage = reason instanceof Error ? reason.message : reason;
    this.failureReasons.set(taskRunId, errorMessage);

    this.logger.error(
      { taskId: task.id, taskRunId, error: errorMessage },
      "Task marked as failed"
    );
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
      (task) => task.context.taskRunId === taskRunId
    );
  }

  /**
   * Gets the workflow outputs based on return mappings
   * @returns Object containing output values
   */
  getOutputs(): Record<string, any> {
    const outputs: Record<string, any> = {};

    // Get the returns config from the workflow configuration
    const returnsConfig = this.config.returns;

    for (const [returnName, returnMapping] of Object.entries(returnsConfig)) {
      const typedReturnMapping = returnMapping as ReturnMapping;

      // Resolve the reference string
      const returnValue = this.resolveReference(typedReturnMapping.reference);

      if (returnValue === undefined) {
        throw new WorkflowExecutionError(
          `Unable to resolve return value for "${returnName}" with reference "${typedReturnMapping.reference}"`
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
