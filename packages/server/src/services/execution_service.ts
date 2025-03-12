import { db } from "../db/database";
import { WorkflowFactory } from "../workflow_factory";
import { WorkflowValidationError, WorkflowExecutionError } from "../errors";
import { map_workflow_run } from "../graphql/mappers";
import {
  WorkflowRun as DBWorkflowRun,
  TaskRun as DBTaskRun,
  RunStatus as DBRunStatus,
  TaskStatus as DBTaskStatus,
} from "../../../shared/types";
import { WorkflowRun } from "../generated/graphql";
import * as crypto from "crypto";

class ExecutionService {
  private workflow_factory = new WorkflowFactory();

  async execute_workflow(id: string, inputs: any[] = []): Promise<WorkflowRun> {
    const entry = await db.getWorkflow(id);
    if (!entry) {
      throw new Error(`Workflow with id ${id} not found`);
    }

    const workflow = JSON.parse(entry.workflow);

    try {
      // Create a new workflow run
      const workflow_run: DBWorkflowRun = {
        id: crypto.randomUUID(),
        workflowId: id,
        status: "RUNNING" as DBRunStatus,
        startedAt: new Date().toISOString(),
        tasks: [],
      };

      // Save the initial workflow run
      await db.createWorkflowRun(workflow_run.id, id, workflow_run);

      // Convert inputs to the format expected by the workflow engine
      const workflow_inputs = (inputs || []).map((input) => ({
        metadata: {
          id: input.metadata.id,
          description: input.metadata.description,
        },
        value: input.value,
      }));

      // Create and initialize the workflow engine
      const workflow_engine = await this.workflow_factory.fromConfig(
        workflow.workflowConfig
      );

      // Set up event handlers for task lifecycle events
      this._setup_event_handlers(workflow_engine, workflow_run, workflow);

      // Start workflow execution in the background to avoid blocking the response
      this._execute_workflow_async(
        workflow_engine,
        workflow_inputs,
        workflow_run,
        id
      );

      // Return the GraphQL version of the workflow run immediately
      return map_workflow_run(workflow_run);
    } catch (error) {
      return this._handle_execution_error(error);
    }
  }

  private _setup_event_handlers(
    workflow_engine: any,
    workflow_run: DBWorkflowRun,
    workflow: any
  ) {
    workflow_engine.onTaskStart = async (taskId: string) => {
      // Find task in the workflow config
      const taskConfig = workflow.workflowConfig.tasks.find(
        (t: any) => t.id === taskId
      );

      if (!taskConfig) {
        console.warn(`Task ${taskId} not found in workflow config`);
        return;
      }

      // Create a new task run entry
      const taskRun: DBTaskRun = {
        id: crypto.randomUUID(),
        taskId: taskId,
        status: "RUNNING" as DBTaskStatus,
        startedAt: new Date().toISOString(),
      };

      // Add task run to workflow run
      workflow_run.tasks.push(taskRun);

      // Update workflow run in database
      await db.updateWorkflowRun(workflow_run.id, workflow_run);

      // Optionally create a separate task run record if needed
      await db.createTaskRun(taskRun.id, workflow_run.id, taskId, taskRun);
    };

    workflow_engine.onTaskComplete = async (taskId: string, output: any) => {
      // Find the task run in the workflow run
      const taskRun = workflow_run.tasks.find((t) => t.taskId === taskId);

      if (taskRun) {
        // Update task run status
        taskRun.status = "COMPLETED" as DBTaskStatus;
        taskRun.completedAt = new Date().toISOString();
        taskRun.output = output;

        // Update workflow run in database
        await db.updateWorkflowRun(workflow_run.id, workflow_run);

        // Update task run in database
        await db.updateTaskRun(taskRun.id, taskRun);
      }
    };

    workflow_engine.onTaskError = async (taskId: string, error: Error) => {
      // Find the task run in the workflow run
      const taskRun = workflow_run.tasks.find((t) => t.taskId === taskId);

      if (taskRun) {
        // Update task run status
        taskRun.status = "FAILED" as DBTaskStatus;
        taskRun.completedAt = new Date().toISOString();
        taskRun.error = error.message;

        // Update workflow run in database
        await db.updateWorkflowRun(workflow_run.id, workflow_run);

        // Update task run in database
        await db.updateTaskRun(taskRun.id, taskRun);
      }
    };
  }

  private _execute_workflow_async(
    workflow_engine: any,
    workflow_inputs: any[],
    workflow_run: DBWorkflowRun,
    id: string
  ) {
    (async () => {
      try {
        // Execute the workflow with the provided inputs
        const outputs = await workflow_engine.evaluate(workflow_inputs);

        // Update workflow run to completed
        workflow_run.status = "COMPLETED" as DBRunStatus;
        workflow_run.completedAt = new Date().toISOString();

        // Calculate duration if needed
        const startDate = new Date(workflow_run.startedAt);
        const endDate = new Date(workflow_run.completedAt);
        workflow_run.duration = (
          endDate.getTime() - startDate.getTime()
        ).toString();

        // Update workflow run in database
        await db.updateWorkflowRun(workflow_run.id, workflow_run);

        console.log(
          `Workflow ${id} completed successfully with ${outputs.length} outputs`
        );
      } catch (error) {
        // Update workflow run to failed
        workflow_run.status = "FAILED" as DBRunStatus;
        workflow_run.completedAt = new Date().toISOString();

        // Update workflow run in database
        await db.updateWorkflowRun(workflow_run.id, workflow_run);

        console.error(`Workflow ${id} failed execution:`, error);
      }
    })().catch((error) => {
      console.error(`Unhandled error in workflow execution:`, error);
    });
  }

  private _handle_execution_error(error: any): never {
    if (error instanceof WorkflowValidationError) {
      throw new Error(`Workflow validation error: ${error.message}`);
    } else if (error instanceof WorkflowExecutionError) {
      throw new Error(`Workflow execution error: ${error.message}`);
    } else {
      throw new Error(`Error running workflow: ${error}`);
    }
  }
}

export const execution_service = new ExecutionService();
