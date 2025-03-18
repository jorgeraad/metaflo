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
  WorkflowTaskCompletedEvent,
} from "../events";
import { serviceManager } from "./service_manager";
import { WorkflowState } from "../workflows/workflow_state";
import { taskExecutionService } from "./task_execution_service";
import { workflowValidator } from "../workflows/validation/workflow_validator";

class ExecutionService {
  private workflowFactory = new WorkflowFactory();
  private eventBus: EventBus;
  private activeWorkflows: Map<string, WorkflowState> = new Map();

  constructor(customEventBus?: EventBus) {
    this.eventBus = customEventBus || eventBus;

    // Register event handlers
    this.eventBus.on(
      EventType.WORKFLOW_TASK_READY,
      this.handleTaskReady.bind(this)
    );

    this.eventBus.on(
      EventType.WORKFLOW_TASK_COMPLETED,
      this.handleTaskCompleted.bind(this)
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
    const workflowState = this.activeWorkflows.get(event.workflowRunId);
    if (!workflowState) {
      console.warn(
        `[ExecutionService] No active workflow found for run ID: ${event.workflowRunId}`
      );
      return;
    }

    console.log(
      `[ExecutionService] Starting task ${event.taskId} in workflow run ${event.workflowRunId}`
    );

    // Get the task from the workflow state
    const task = workflowState.pendingTasks.get(event.taskId);
    if (task) {
      // Execute the task through the TaskExecutionService
      await taskExecutionService.executeTask(task, workflowState);
    } else {
      console.warn(
        `[ExecutionService] Task ${event.taskId} not found in workflow run ${event.workflowRunId}`
      );
    }
  }

  /**
   * Handles task completed events, which are emitted when a task has finished execution.
   */
  private async handleTaskCompleted(
    event: WorkflowTaskCompletedEvent
  ): Promise<void> {
    const workflowState = this.activeWorkflows.get(event.workflowRunId);
    if (!workflowState) {
      console.warn(
        `[ExecutionService] No active workflow found for run ID: ${event.workflowRunId}`
      );
      return;
    }

    console.log(
      `[ExecutionService] Task ${event.taskId} completed in workflow run ${event.workflowRunId}`
    );

    // Check if workflow is complete
    if (workflowState.isComplete()) {
      // If workflow is complete, remove it from active workflows
      this.activeWorkflows.delete(event.workflowRunId);
      console.log(
        `[ExecutionService] All tasks complete for workflow run ${event.workflowRunId}`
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

      // Convert inputs to the format expected by the workflow
      const workflowInputs = (inputs || []).map((input) => ({
        metadata: {
          id: input.metadata.id,
          description: input.metadata.description,
        },
        value: input.value,
      }));

      // Validate workflow configuration and inputs
      workflowValidator.validateWorkflow(workflow.workflowConfig);
      workflowValidator.validateWorkflowInputs(
        workflowInputs,
        workflow.workflowConfig.inputs,
        workflow.workflowConfig.tasks
      );

      // Create tasks from config
      const tasks = workflow.workflowConfig.tasks.map((taskDef: any) =>
        this.workflowFactory.createTask(taskDef)
      );

      // Create and initialize workflow state
      const workflowState = new WorkflowState(
        workflow.workflowConfig,
        tasks,
        workflowRunId
      );

      // Set inputs and setup task dependencies
      workflowState.setInputs(workflowInputs);
      workflowState.setupTaskDependencies();

      // Store the workflow state in active workflows
      this.activeWorkflows.set(workflowRunId, workflowState);

      // Emit workflow run started event
      await this.eventBus.emit(
        EventFactory.createWorkflowRunStartedEvent({
          workflowRunId: workflowRun.id,
          workflowId: id,
          inputs: inputs || [],
        })
      );

      // Find initially ready tasks and emit events for them
      const readyTasks = workflowState.findReadyTasks();
      for (const task of readyTasks) {
        const taskDef = workflowState.getTaskDefinition(task.id);
        await this.eventBus.emit(
          EventFactory.createWorkflowTaskReadyEvent({
            taskId: task.id,
            workflowRunId: workflowRun.id,
            taskType: taskDef?.type || "unknown",
          })
        );
      }

      // Return the GraphQL version of the workflow run immediately
      return mapWorkflowRun(workflowRun);
    } catch (error) {
      return this._handleExecutionError(error);
    }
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
