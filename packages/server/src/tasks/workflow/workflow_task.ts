import { Task, InputParameterMapping, OutputParameterMapping } from "../task";
import { WorkflowTaskInput, WorkflowTaskOutput } from "./workflow_schemas";
import {
  TaskType,
  Value,
  WorkflowConfig,
  RunStatus,
} from "../../../../shared/types";
import { WorkflowFactory } from "../../workflows/workflow_factory";
import * as crypto from "crypto";
import { EventBus, EventFactory, eventBus, EventType } from "../../events";
import { db } from "../../db/database";

/**
 * WorkflowTask executes a nested workflow as a task within a parent workflow.
 * This allows for composition of workflows and enables complex workflow patterns.
 */
export class WorkflowTask extends Task<WorkflowTaskInput, WorkflowTaskOutput> {
  private workflowFactory: WorkflowFactory;
  private eventBus: EventBus;

  constructor(
    id: string,
    inputParameterMappings: InputParameterMapping[],
    outputParameterMappings: OutputParameterMapping[],
    workflowFactory?: WorkflowFactory,
    customEventBus?: EventBus
  ) {
    super(id, inputParameterMappings, outputParameterMappings);
    this.workflowFactory = workflowFactory || new WorkflowFactory();
    this.eventBus = customEventBus || eventBus;
  }

  protected getTaskType(): TaskType {
    return TaskType.WORKFLOW;
  }

  /**
   * Execute the nested workflow with the provided inputs
   */
  async run(inputs: WorkflowTaskInput): Promise<WorkflowTaskOutput> {
    console.log(
      `[WorkflowTask ${this.id}] Starting execution of nested workflow`
    );

    try {
      // Extract workflow config from inputs
      const workflowConfig = inputs.workflowConfig.value as WorkflowConfig;
      const workflowInputs = inputs.inputs || [];

      // Get the parent workflow run ID from task context
      const parentWorkflowRunId = this.getWorkflowRunId();

      // Create a new workflow run ID for the nested workflow
      const workflowRunId = crypto.randomUUID();

      // Create a promise that will be resolved when the workflow completes
      const workflowCompletion = new Promise<Value[]>((resolve, reject) => {
        // Listen for workflow completion event
        const completeHandler = async (event: any) => {
          if (event.workflowRunId === workflowRunId) {
            // Remove event listeners to prevent memory leaks
            this.eventBus.off(
              EventType.WORKFLOW_RUN_COMPLETED,
              completeHandler
            );
            this.eventBus.off(EventType.WORKFLOW_RUN_FAILED, failHandler);

            // Resolve with the workflow outputs
            resolve(event.outputs || []);
          }
        };

        // Listen for workflow failure event
        const failHandler = async (event: any) => {
          if (event.workflowRunId === workflowRunId) {
            // Remove event listeners to prevent memory leaks
            this.eventBus.off(
              EventType.WORKFLOW_RUN_COMPLETED,
              completeHandler
            );
            this.eventBus.off(EventType.WORKFLOW_RUN_FAILED, failHandler);

            // Reject with the error
            reject(new Error(event.error));
          }
        };

        // Register event handlers
        this.eventBus.on(EventType.WORKFLOW_RUN_COMPLETED, completeHandler);
        this.eventBus.on(EventType.WORKFLOW_RUN_FAILED, failHandler);
      });

      // Create a workflow run entry in the database with parent reference
      const workflowRun = {
        id: workflowRunId,
        workflowId: "embedded-workflow",
        status: "RUNNING" as RunStatus,
        startedAt: new Date().toISOString(),
        tasks: [],
        parentWorkflowRunId:
          parentWorkflowRunId !== "unknown" ? parentWorkflowRunId : undefined,
      };

      // Save to database
      await db.createWorkflowRun(
        workflowRunId,
        "embedded-workflow", // We don't have a saved ID for embedded workflows
        workflowRun
      );

      console.log(
        `[WorkflowTask ${this.id}] Created nested workflow run ${workflowRunId} with parent ${parentWorkflowRunId}`
      );

      // Emit workflow run started event
      await this.eventBus.emit(
        EventFactory.createWorkflowRunStartedEvent({
          workflowRunId: workflowRunId,
          workflowId: "embedded-workflow",
          inputs: workflowInputs,
        })
      );

      // Wait for the workflow to complete
      console.log(
        `[WorkflowTask ${this.id}] Waiting for nested workflow to complete`
      );

      const outputs = await workflowCompletion;

      console.log(
        `[WorkflowTask ${this.id}] Nested workflow execution completed successfully with ${outputs.length} outputs`
      );

      // Return the workflow outputs
      return {
        outputs,
      };
    } catch (error) {
      console.error(
        `[WorkflowTask ${this.id}] Nested workflow execution failed:`,
        error
      );
      throw new Error(
        `Nested workflow execution failed: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }
}
