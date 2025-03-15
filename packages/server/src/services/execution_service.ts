import { db } from "../db/database";
import { WorkflowFactory } from "../workflows/workflow_factory";
import { WorkflowValidationError, WorkflowExecutionError } from "../errors";
import { mapWorkflowRun } from "../graphql/mappers";
import {
  WorkflowRun as DBWorkflowRun,
  RunStatus as DBRunStatus,
} from "../../../shared/types";
import { WorkflowRun } from "../graphql/generated/graphql";
import * as crypto from "crypto";
import {
  EventBus,
  EventFactory,
  eventBus,
  EventType,
  WorkflowTaskReadyEvent,
} from "../events";
import { serviceManager } from "./service_manager";
import { WorkflowEngine } from "../workflows/workflow";

class ExecutionService {
  private workflowFactory = new WorkflowFactory();
  private eventBus: EventBus;
  private activeWorkflows: Map<string, WorkflowEngine> = new Map();

  constructor(customEventBus?: EventBus) {
    this.eventBus = customEventBus || eventBus;

    // Register event handlers
    this.eventBus.on(
      EventType.WORKFLOW_TASK_READY,
      this.handleTaskReady.bind(this)
    );

    // Ensure the services are initialized through ServiceManager
    try {
      serviceManager.taskRunPersistenceService;
      serviceManager.workflowRunPersistenceService;
    } catch (error) {
      console.warn(
        "[ExecutionService] Services not initialized. Make sure ServiceManager.initialize() is called before using ExecutionService."
      );
    }
  }

  /**
   * Handles task ready events, which are emitted when a task is ready to be executed.
   */
  private async handleTaskReady(event: WorkflowTaskReadyEvent): Promise<void> {
    const workflow = this.activeWorkflows.get(event.workflowRunId);
    if (!workflow) {
      console.warn(
        `[ExecutionService] No active workflow found for run ID: ${event.workflowRunId}`
      );
      return;
    }

    console.log(
      `[ExecutionService] Starting task ${event.taskId} in workflow run ${event.workflowRunId}`
    );

    // Get the task from the workflow engine
    const task = workflow.pendingTasks.get(event.taskId);
    if (task) {
      try {
        // Execute the task
        await workflow.startTask(task);

        // After task completion, check for more ready tasks
        workflow.findAndEmitReadyTasks();

        // Check if workflow is complete (no more pending or running tasks)
        if (
          workflow.pendingTasks.size === 0 &&
          workflow.runningTasks.size === 0
        ) {
          console.log(
            `[ExecutionService] All tasks complete for workflow run ${event.workflowRunId}`
          );
        }
      } catch (error) {
        console.error(
          `[ExecutionService] Error executing task ${event.taskId}:`,
          error
        );
        // Task failures are already handled by the task's execute method

        // Check for more ready tasks in case the workflow can continue
        workflow.findAndEmitReadyTasks();
      }
    } else {
      console.warn(
        `[ExecutionService] Task ${event.taskId} not found in workflow run ${event.workflowRunId}`
      );
    }
  }

  async executeWorkflow(id: string, inputs: any[] = []): Promise<WorkflowRun> {
    const entry = await db.getWorkflow(id);
    if (!entry) {
      throw new Error(`Workflow with id ${id} not found`);
    }

    const workflow = JSON.parse(entry.workflow);

    try {
      // Create a new workflow run
      const workflowRunId = crypto.randomUUID();
      const workflowRun: DBWorkflowRun = {
        id: workflowRunId,
        workflowId: id,
        status: "RUNNING" as DBRunStatus,
        startedAt: new Date().toISOString(),
        tasks: [],
      };

      // Save the initial workflow run
      await db.createWorkflowRun(workflowRun.id, id, workflowRun);

      // Emit workflow run started event
      await this.eventBus.emit(
        EventFactory.createWorkflowRunStartedEvent({
          workflowRunId: workflowRun.id,
          workflowId: id,
          inputs: inputs || [],
        })
      );

      // Convert inputs to the format expected by the workflow engine
      const workflowInputs = (inputs || []).map((input) => ({
        metadata: {
          id: input.metadata.id,
          description: input.metadata.description,
        },
        value: input.value,
      }));

      // Create and initialize the workflow engine with the workflow run ID
      const workflowEngine = await this.workflowFactory.fromConfig(
        workflow.workflowConfig,
        workflowRun.id // Pass the workflow run ID to the engine
      );

      // Start workflow execution in the background to avoid blocking the response
      this._executeWorkflowAsync(
        workflowEngine,
        workflowInputs,
        workflowRun,
        id
      );

      // Return the GraphQL version of the workflow run immediately
      return mapWorkflowRun(workflowRun);
    } catch (error) {
      return this._handleExecutionError(error);
    }
  }

  private _executeWorkflowAsync(
    workflowEngine: WorkflowEngine,
    workflowInputs: any[],
    workflowRun: DBWorkflowRun,
    id: string
  ) {
    (async () => {
      try {
        // Store the workflow engine in the active workflows map
        this.activeWorkflows.set(workflowRun.id, workflowEngine);

        // Execute the workflow with the provided inputs
        // This now returns a promise that resolves when the workflow is complete
        const outputs = await workflowEngine.evaluate(workflowInputs);

        // Update workflow run to completed
        workflowRun.status = "COMPLETED" as DBRunStatus;
        workflowRun.completedAt = new Date().toISOString();

        // Set the workflow outputs
        workflowRun.output = outputs;

        // Calculate duration
        const startDate = new Date(workflowRun.startedAt);
        const endDate = new Date(workflowRun.completedAt);
        workflowRun.duration = (
          endDate.getTime() - startDate.getTime()
        ).toString();

        // Update workflow run in database
        await db.updateWorkflowRun(workflowRun.id, workflowRun);

        // Clean up the active workflow
        this.activeWorkflows.delete(workflowRun.id);

        // Emit workflow run completed event
        await this.eventBus.emit(
          EventFactory.createWorkflowRunCompletedEvent({
            workflowRunId: workflowRun.id,
            outputs: outputs || [],
            duration: workflowRun.duration,
          })
        );

        console.log(
          `Workflow ${id} completed successfully with ${outputs.length} outputs`
        );
      } catch (error) {
        // Update workflow run to failed
        workflowRun.status = "FAILED" as DBRunStatus;
        workflowRun.completedAt = new Date().toISOString();

        // Set the error message
        workflowRun.error =
          error instanceof Error ? error.message : String(error);

        // Update workflow run in database
        await db.updateWorkflowRun(workflowRun.id, workflowRun);

        // Clean up the active workflow
        this.activeWorkflows.delete(workflowRun.id);

        // Emit workflow run failed event
        await this.eventBus.emit(
          EventFactory.createWorkflowRunFailedEvent({
            workflowRunId: workflowRun.id,
            error: error instanceof Error ? error.message : String(error),
          })
        );

        console.error(`Workflow ${id} failed execution:`, error);
      }
    })().catch((error) => {
      console.error(`Unhandled error in workflow execution:`, error);
      // Clean up the active workflow in case of unhandled errors
      this.activeWorkflows.delete(workflowRun.id);
    });
  }

  private _handleExecutionError(error: any): never {
    if (error instanceof WorkflowValidationError) {
      throw new Error(`Workflow validation error: ${error.message}`);
    } else if (error instanceof WorkflowExecutionError) {
      throw new Error(`Workflow execution error: ${error.message}`);
    } else {
      throw new Error(`Error running workflow: ${error}`);
    }
  }
}

// Export a singleton instance
export const executionService = new ExecutionService(eventBus);
