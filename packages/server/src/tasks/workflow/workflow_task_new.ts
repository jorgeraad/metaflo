import { TaskType, TaskInputs } from "../../../../shared/types";
import { WorkflowConfigNew } from "../../../../shared/types_new";
import { TaskBase, TaskNew } from "../task_new";
import { TaskContext } from "../task";
import { ExecutionContext } from "../../utils/reference_resolver";
import { EventBus } from "../../events";
import { EventFactory } from "../../events/event_factory";
import { WorkflowStateNew } from "../../workflows/workflow_state_new";
import crypto from "crypto";

/**
 * Interface for factory-like objects that can create tasks
 */
export interface TaskFactoryLike {
  createTasks(config: WorkflowConfigNew, context: TaskContext): TaskBase[];
}

/**
 * Task for executing nested workflows with reference-based parameters
 */
export class WorkflowTaskNew extends TaskBase {
  /**
   * Creates a new workflow task instance
   * @param id Unique identifier for the task
   * @param inputs Input parameter mappings
   * @param context Execution context information
   * @param eventBus Event bus for emitting workflow events
   * @param taskFactory Factory for creating task instances
   */
  constructor(
    id: string,
    inputs: TaskInputs,
    context: TaskContext,
    private eventBus: EventBus,
    private taskFactory: TaskFactoryLike
  ) {
    super(id, inputs, context);
  }
  
  /**
   * Gets the task type
   * @returns WORKFLOW task type
   */
  getTaskType(): TaskType {
    return TaskType.WORKFLOW;
  }
  
  /**
   * Runs the workflow task with resolved inputs
   * @param inputs Object containing resolved input values
   * @returns Promise resolving to task outputs
   */
  async run(inputs: Record<string, any>): Promise<Record<string, any>> {
    // Extract workflow configuration and inputs
    const { workflowConfig, workflowInputs = {} } = inputs;
    
    if (!workflowConfig || typeof workflowConfig !== 'object') {
      throw new Error(`Workflow task requires a workflowConfig parameter`);
    }
    
    // Create unique ID for this workflow run
    const workflowRunId = crypto.randomUUID();
    
    // Create child workflow context
    const childContext: TaskContext = {
      rootTaskRunId: this.context.rootTaskRunId,
      taskRunId: workflowRunId,
      parentTaskRunId: this.context.taskRunId
    };
    
    // Emit workflow started event
    await this.eventBus.emit(
      EventFactory.createTaskStartedEvent({
        taskId: workflowConfig.id,
        taskRunId: workflowRunId,
        parentTaskRunId: this.context.taskRunId,
        rootTaskRunId: this.context.rootTaskRunId,
        taskType: TaskType.WORKFLOW,
        taskConfig: workflowConfig
      })
    );
    
    try {
      // Create tasks for the workflow
      const tasks = this.taskFactory.createTasks(workflowConfig, childContext);
      
      // Create workflow state
      const workflowState = new WorkflowStateNew(workflowConfig, tasks, workflowRunId);
      
      // Set workflow inputs
      workflowState.setArgs(workflowInputs);
      
      // Setup task dependencies
      workflowState.setupTaskDependencies();
      
      // Execute the workflow
      await this.executeWorkflow(workflowState);
      
      // Map outputs based on returns configuration
      const outputs = workflowState.getOutputs();
      
      // Emit workflow completed event
      await this.eventBus.emit(
        EventFactory.createTaskCompletedEvent({
          taskRunId: workflowRunId,
          parentTaskRunId: this.context.taskRunId,
          taskType: TaskType.WORKFLOW,
          outputs: Object.values(outputs)
        })
      );
      
      return outputs;
    } catch (error) {
      // Emit workflow failed event
      const errorMessage = error instanceof Error ? error.message : String(error);
      await this.eventBus.emit(
        EventFactory.createTaskFailedEvent({
          taskRunId: workflowRunId,
          parentTaskRunId: this.context.taskRunId || '',
          taskType: TaskType.WORKFLOW,
          error: errorMessage
        })
      );
      
      throw error;
    }
  }
  
  /**
   * Executes a workflow by running all tasks in the correct order
   * @param workflowState Workflow state to execute
   */
  private async executeWorkflow(workflowState: WorkflowStateNew): Promise<void> {
    // Keep executing tasks until workflow is complete
    while (!workflowState.isComplete()) {
      // Find tasks that are ready to run
      const readyTasks = workflowState.findReadyTasks();
      
      if (readyTasks.length === 0) {
        if (workflowState.hasRunningTasks()) {
          // Wait for running tasks to complete
          await new Promise(resolve => setTimeout(resolve, 100));
          continue;
        } else if (workflowState.hasPendingTasks()) {
          // No ready tasks and nothing running but still has pending tasks - deadlock
          throw new Error("Deadlock detected: pending tasks with no ready tasks");
        } else {
          // No ready tasks, nothing running, and no pending tasks - we're done
          break;
        }
      }
      
      // Run all ready tasks in parallel
      await Promise.all(
        readyTasks.map(task => {
          if (task instanceof TaskBase) {
            return this.executeTask(task, workflowState);
          } else {
            throw new Error(`Task ${task.id} is not a TaskBase instance`);
          }
        })
      );
    }
    
    // Check if any tasks failed
    if (workflowState.hasFailedTasks()) {
      const failures = workflowState.getFailureReasons();
      const failureMessages = Array.from(failures.entries())
        .map(([taskId, reason]) => `Task ${taskId}: ${reason}`)
        .join("; ");
      
      throw new Error(`Workflow execution failed: ${failureMessages}`);
    }
  }
  
  /**
   * Executes a single task within the workflow
   * @param task Task to execute
   * @param workflowState Current workflow state
   */
  private async executeTask(
    task: TaskBase,
    workflowState: WorkflowStateNew
  ): Promise<void> {
    try {
      // Mark task as running
      workflowState.markTaskAsRunning(task.id);
      
      // Emit task started event
      await this.eventBus.emit(
        EventFactory.createTaskStartedEvent({
          taskId: task.id,
          taskRunId: task.context.taskRunId,
          parentTaskRunId: task.context.parentTaskRunId,
          rootTaskRunId: task.context.rootTaskRunId,
          taskType: task.getTaskType(),
          taskConfig: task.inputs
        })
      );
      
      // Execute the task
      const context = workflowState.getExecutionContext();
      const result = await task.execute(context);
      
      // Update workflow state with the results
      workflowState.completeTask(task.id, result);
      
      // Emit task completed event
      await this.eventBus.emit(
        EventFactory.createTaskCompletedEvent({
          taskRunId: task.context.taskRunId,
          parentTaskRunId: task.context.parentTaskRunId,
          taskType: task.getTaskType(),
          outputs: Object.values(result)
        })
      );
    } catch (error) {
      // Mark task as failed
      const errorMessage = error instanceof Error ? error.message : String(error);
      workflowState.failTask(task.id, errorMessage);
      
      // Emit task failed event
      await this.eventBus.emit(
        EventFactory.createTaskFailedEvent({
          taskRunId: task.context.taskRunId,
          parentTaskRunId: task.context.parentTaskRunId || '',
          taskType: task.getTaskType(),
          error: errorMessage
        })
      );
    }
  }
}