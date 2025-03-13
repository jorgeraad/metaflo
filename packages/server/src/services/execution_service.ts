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
import { EventBus, EventFactory, eventBus } from "../events";
import { serviceManager } from "./service_manager";

class ExecutionService {
  private workflowFactory = new WorkflowFactory();
  private eventBus: EventBus;

  constructor(customEventBus?: EventBus) {
    this.eventBus = customEventBus || eventBus;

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
    workflowEngine: any,
    workflowInputs: any[],
    workflowRun: DBWorkflowRun,
    id: string
  ) {
    (async () => {
      try {
        // Execute the workflow with the provided inputs
        const outputs = await workflowEngine.evaluate(workflowInputs);

        // Update workflow run to completed
        workflowRun.status = "COMPLETED" as DBRunStatus;
        workflowRun.completedAt = new Date().toISOString();

        // Calculate duration
        const startDate = new Date(workflowRun.startedAt);
        const endDate = new Date(workflowRun.completedAt);
        workflowRun.duration = (
          endDate.getTime() - startDate.getTime()
        ).toString();

        // Update workflow run in database
        await db.updateWorkflowRun(workflowRun.id, workflowRun);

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

        // Update workflow run in database
        await db.updateWorkflowRun(workflowRun.id, workflowRun);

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
