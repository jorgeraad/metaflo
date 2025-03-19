import { Task, TaskContext } from "../tasks/task";
import { WorkflowState } from "../workflows/workflow_state";
import { EventBus, EventFactory, eventBus, EventType } from "../events";
import { serviceManager } from "./service_manager";
import { db } from "../db/database";
import { RunStatus } from "../../../shared/types";

export class TaskExecutionService {
  private eventBus: EventBus;

  constructor(customEventBus?: EventBus) {
    this.eventBus = customEventBus || eventBus;

    // Register listener for workflow completion events to update DB
    this.eventBus.on(
      EventType.WORKFLOW_RUN_COMPLETED,
      this.handleWorkflowCompleted.bind(this)
    );

    // Register listener for workflow failure events to update DB
    this.eventBus.on(
      EventType.WORKFLOW_RUN_FAILED,
      this.handleWorkflowFailed.bind(this)
    );
  }

  /**
   * Handle workflow completed events by updating the database
   */
  private async handleWorkflowCompleted(event: any): Promise<void> {
    try {
      // Get the existing workflow run
      const workflowRun = await db.getWorkflowRun(event.workflowRunId);
      if (!workflowRun) {
        console.warn(
          `Workflow run ${event.workflowRunId} not found in database`
        );
        return;
      }

      // Update status and completion time
      workflowRun.status = "COMPLETED" as RunStatus;
      workflowRun.completedAt = new Date().toISOString();
      workflowRun.output = event.outputs;

      // Calculate duration for logging purposes
      let durationMs = 0;
      if (workflowRun.startedAt) {
        const startDate = new Date(workflowRun.startedAt);
        const endDate = new Date(workflowRun.completedAt);
        durationMs = endDate.getTime() - startDate.getTime();
        console.log(`Workflow execution took ${durationMs}ms`);
      }

      // Update the workflow run in the database
      await db.updateWorkflowRun(event.workflowRunId, workflowRun);

      console.log(
        `Updated workflow run ${event.workflowRunId} to COMPLETED status`
      );
    } catch (error) {
      console.error(
        `Error updating workflow run ${event.workflowRunId}:`,
        error
      );
    }
  }

  /**
   * Handle workflow failed events by updating the database
   */
  private async handleWorkflowFailed(event: any): Promise<void> {
    try {
      // Get the existing workflow run
      const workflowRun = await db.getWorkflowRun(event.workflowRunId);
      if (!workflowRun) {
        console.warn(
          `Workflow run ${event.workflowRunId} not found in database`
        );
        return;
      }

      // Update status and completion time
      workflowRun.status = "FAILED" as RunStatus;
      workflowRun.completedAt = new Date().toISOString();
      workflowRun.error = event.error;

      // Calculate duration for logging purposes
      let durationMs = 0;
      if (workflowRun.startedAt) {
        const startDate = new Date(workflowRun.startedAt);
        const endDate = new Date(workflowRun.completedAt);
        durationMs = endDate.getTime() - startDate.getTime();
        console.log(`Failed workflow execution took ${durationMs}ms`);
      }

      // Update the workflow run in the database
      await db.updateWorkflowRun(event.workflowRunId, workflowRun);

      console.log(
        `Updated workflow run ${event.workflowRunId} to FAILED status`
      );
    } catch (error) {
      console.error(
        `Error updating workflow run ${event.workflowRunId}:`,
        error
      );
    }
  }

  /**
   * Execute a task and update the workflow state
   */
  public async executeTask(
    task: Task<any, any>,
    workflowState: WorkflowState
  ): Promise<void> {
    try {
      // Set the task context with the workflow run ID
      const taskContext: TaskContext = {
        workflowRunId: workflowState.workflowRunId,
      };
      task.setContext(taskContext);

      // Mark task as running in workflow state
      workflowState.markTaskAsRunning(task.id);

      console.log(
        `[TaskExecutionService] Executing task ${task.id} in workflow run ${workflowState.workflowRunId}`
      );

      // Emit task started event
      await this.eventBus.emit(
        EventFactory.createTaskStartedEvent({
          taskId: task.id,
          workflowRunId: workflowState.workflowRunId,
          taskType: workflowState.getTaskDefinition(task.id)?.type || "unknown",
          taskConfig: {
            inputs: task.inputParameterMappings,
            outputs: task.outputParameterMappings,
          },
          parentTaskRunId: task.getParentTaskRunId(),
        })
      );

      // Execute the task
      const result = await task.execute(workflowState.valueStore);

      // Update the workflow state with the task results
      workflowState.completeTask(task.id, result);

      // Emit task completed event
      await this.eventBus.emit(
        EventFactory.createTaskCompletedEvent({
          taskId: task.id,
          workflowRunId: workflowState.workflowRunId,
          taskType: workflowState.getTaskDefinition(task.id)?.type || "unknown",
          outputs: result,
        })
      );

      // Find and emit events for newly ready tasks
      this.findAndEmitReadyTasks(workflowState);

      // Check if workflow is complete
      if (workflowState.isComplete()) {
        await this.completeWorkflow(workflowState);
      }
    } catch (error) {
      console.error(
        `[TaskExecutionService] Error executing task ${task.id}:`,
        error
      );

      // Mark task as failed in workflow state
      workflowState.failTask(task.id);

      // Emit task failed event
      await this.eventBus.emit(
        EventFactory.createTaskFailedEvent({
          taskId: task.id,
          workflowRunId: workflowState.workflowRunId,
          error: error instanceof Error ? error.message : String(error),
        })
      );

      // Find more ready tasks in case the workflow can continue
      this.findAndEmitReadyTasks(workflowState);
    }
  }

  /**
   * Find tasks that are ready to run and emit events for them
   */
  private findAndEmitReadyTasks(workflowState: WorkflowState): void {
    console.log(`[TaskExecutionService] Finding ready tasks...`);
    const readyTasks = workflowState.findReadyTasks();
    console.log(
      `[TaskExecutionService] Found ${readyTasks.length} ready tasks`
    );

    // Emit events for each ready task
    for (const task of readyTasks) {
      // Find the task definition from the config
      const taskDef = workflowState.getTaskDefinition(task.id);

      // Emit task ready event to signal that this task can be executed
      this.eventBus.emit(
        EventFactory.createWorkflowTaskReadyEvent({
          taskId: task.id,
          workflowRunId: workflowState.workflowRunId,
          taskType: taskDef?.type || "unknown",
        })
      );
    }
  }

  /**
   * Complete the workflow by emitting completion event
   */
  private async completeWorkflow(workflowState: WorkflowState): Promise<void> {
    console.log(`[TaskExecutionService] Workflow complete, preparing outputs`);

    try {
      // Get final outputs
      const outputs = workflowState.getOutputs();

      // Emit workflow completed event
      await this.eventBus.emit(
        EventFactory.createWorkflowRunCompletedEvent({
          workflowRunId: workflowState.workflowRunId,
          outputs: outputs,
          duration: "0", // Duration is calculated in the handleWorkflowCompleted method
        })
      );
    } catch (error) {
      console.error(`[TaskExecutionService] Error completing workflow:`, error);

      // Emit workflow failed event
      await this.eventBus.emit(
        EventFactory.createWorkflowRunFailedEvent({
          workflowRunId: workflowState.workflowRunId,
          error: error instanceof Error ? error.message : String(error),
        })
      );
    }
  }
}

// Export a singleton instance
export const taskExecutionService = new TaskExecutionService(eventBus);
