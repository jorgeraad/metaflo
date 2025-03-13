import { db } from "../db/database";
import { WorkflowFactory } from "../workflows/workflow_factory";
import { WorkflowValidationError, WorkflowExecutionError } from "../errors";
import { mapWorkflowRun } from "../graphql/mappers";
import {
  WorkflowRun as DBWorkflowRun,
  TaskRun as DBTaskRun,
  RunStatus as DBRunStatus,
  TaskStatus as DBTaskStatus,
} from "../../../shared/types";
import { WorkflowRun } from "../graphql/generated/graphql";
import * as crypto from "crypto";

class ExecutionService {
  private workflowFactory = new WorkflowFactory();

  async executeWorkflow(id: string, inputs: any[] = []): Promise<WorkflowRun> {
    const entry = await db.getWorkflow(id);
    if (!entry) {
      throw new Error(`Workflow with id ${id} not found`);
    }

    const workflow = JSON.parse(entry.workflow);

    try {
      // Create a new workflow run
      const workflowRun: DBWorkflowRun = {
        id: crypto.randomUUID(),
        workflowId: id,
        status: "RUNNING" as DBRunStatus,
        startedAt: new Date().toISOString(),
        tasks: [],
      };

      // Save the initial workflow run
      await db.createWorkflowRun(workflowRun.id, id, workflowRun);

      // Convert inputs to the format expected by the workflow engine
      const workflowInputs = (inputs || []).map((input) => ({
        metadata: {
          id: input.metadata.id,
          description: input.metadata.description,
        },
        value: input.value,
      }));

      // Create and initialize the workflow engine
      const workflowEngine = await this.workflowFactory.fromConfig(
        workflow.workflowConfig
      );

      // Set up event handlers for task lifecycle events
      this._setupEventHandlers(workflowEngine, workflowRun, workflow);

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

  private _setupEventHandlers(
    workflowEngine: any,
    workflowRun: DBWorkflowRun,
    workflow: any
  ) {
    workflowEngine.onTaskStart = async (taskId: string) => {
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
      workflowRun.tasks.push(taskRun);

      // Update workflow run in database
      await db.updateWorkflowRun(workflowRun.id, workflowRun);

      // Optionally create a separate task run record if needed
      await db.createTaskRun(taskRun.id, workflowRun.id, taskId, taskRun);
    };

    workflowEngine.onTaskComplete = async (taskId: string, output: any) => {
      // Find the task run in the workflow run
      const taskRun = workflowRun.tasks.find((t) => t.taskId === taskId);

      if (taskRun) {
        // Update task run status
        taskRun.status = "COMPLETED" as DBTaskStatus;
        taskRun.completedAt = new Date().toISOString();
        taskRun.output = output;

        // Update workflow run in database
        await db.updateWorkflowRun(workflowRun.id, workflowRun);

        // Update task run in database
        await db.updateTaskRun(taskRun.id, taskRun);
      }
    };

    workflowEngine.onTaskError = async (taskId: string, error: Error) => {
      // Find the task run in the workflow run
      const taskRun = workflowRun.tasks.find((t) => t.taskId === taskId);

      if (taskRun) {
        // Update task run status
        taskRun.status = "FAILED" as DBTaskStatus;
        taskRun.completedAt = new Date().toISOString();
        taskRun.error = error.message;

        // Update workflow run in database
        await db.updateWorkflowRun(workflowRun.id, workflowRun);

        // Update task run in database
        await db.updateTaskRun(taskRun.id, taskRun);
      }
    };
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

        // Calculate duration if needed
        const startDate = new Date(workflowRun.startedAt);
        const endDate = new Date(workflowRun.completedAt);
        workflowRun.duration = (
          endDate.getTime() - startDate.getTime()
        ).toString();

        // Update workflow run in database
        await db.updateWorkflowRun(workflowRun.id, workflowRun);

        console.log(
          `Workflow ${id} completed successfully with ${outputs.length} outputs`
        );
      } catch (error) {
        // Update workflow run to failed
        workflowRun.status = "FAILED" as DBRunStatus;
        workflowRun.completedAt = new Date().toISOString();

        // Update workflow run in database
        await db.updateWorkflowRun(workflowRun.id, workflowRun);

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

export const executionService = new ExecutionService();
