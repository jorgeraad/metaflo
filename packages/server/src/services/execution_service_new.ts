import { TaskType } from "../../../shared/types";
import { WorkflowConfigNew } from "../../../shared/types_new";
import { EventBus } from "../events";
import { EventFactory } from "../events/event_factory";
import { TaskFactoryNew } from "../tasks/task_factory_new";
import { WorkflowStateNew } from "../workflows/workflow_state_new";
import crypto from "crypto";
import { TaskBase } from "../tasks/task_new";
import { TaskContext } from "../tasks/task";

/**
 * Service for executing workflows using the reference-based parameter system
 */
export class ExecutionServiceNew {
  /**
   * Creates a new execution service
   * @param eventBus Event bus for emitting workflow events
   * @param taskFactory Factory for creating task instances
   */
  constructor(
    private eventBus: EventBus,
    private taskFactory: TaskFactoryNew
  ) {}
  
  /**
   * Executes a workflow with the given inputs
   * @param workflowConfig Workflow configuration
   * @param inputs Workflow input arguments
   * @returns Object containing workflow output values
   */
  async executeWorkflow(
    workflowConfig: WorkflowConfigNew,
    inputs: Record<string, any> = {}
  ): Promise<Record<string, any>> {
    // Generate unique ID for this workflow run
    const workflowRunId = crypto.randomUUID();
    
    try {
      // Emit workflow started event
      await this.eventBus.emit(
        EventFactory.createTaskStartedEvent({
          taskId: workflowConfig.id,
          taskRunId: workflowRunId,
          parentTaskRunId: undefined,
          rootTaskRunId: workflowRunId,
          taskType: TaskType.WORKFLOW,
          taskConfig: workflowConfig
        })
      );
      
      // Create task context for workflow tasks
      const rootContext: TaskContext = {
        rootTaskRunId: workflowRunId,
        taskRunId: workflowRunId,
        parentTaskRunId: undefined
      };
      
      // Create tasks for the workflow
      const tasks = this.taskFactory.createTasks(workflowConfig, rootContext);
      
      // Create workflow state
      const workflowState = new WorkflowStateNew(workflowConfig, tasks, workflowRunId);
      
      // Set workflow inputs
      workflowState.setArgs(inputs);
      
      // Setup dependencies based on references
      workflowState.setupTaskDependencies();
      
      // Execute workflow
      await this.executeWorkflowTasks(workflowState);
      
      // Check for failures
      if (workflowState.hasFailedTasks()) {
        const failures = workflowState.getFailureReasons();
        const failureMessages = Array.from(failures.entries())
          .map(([taskId, reason]) => `Task ${taskId}: ${reason}`)
          .join("; ");
        
        throw new Error(`Workflow execution failed: ${failureMessages}`);
      }
      
      // Get workflow outputs
      const outputs = workflowState.getOutputs();
      
      // Emit workflow completed event
      await this.eventBus.emit(
        EventFactory.createTaskCompletedEvent({
          taskRunId: workflowRunId,
          parentTaskRunId: undefined,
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
          parentTaskRunId: '',
          taskType: TaskType.WORKFLOW,
          error: errorMessage
        })
      );
      
      throw error;
    }
  }
  
  /**
   * Executes all tasks in a workflow according to their dependencies
   * @param workflowState Current workflow state
   */
  private async executeWorkflowTasks(workflowState: WorkflowStateNew): Promise<void> {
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