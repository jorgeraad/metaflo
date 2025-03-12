import { db } from "../db/database";
import * as crypto from "crypto";
import { map_workflow_run, map_run_status } from "../graphql/mappers";
import { WorkflowRun } from "../generated/graphql";

class WorkflowService {
  async list_workflows() {
    const entries = await db.listWorkflows();
    return entries.map((entry) => JSON.parse(entry.workflow));
  }

  async get_workflow(id: string) {
    const entry = await db.getWorkflow(id);
    return entry ? JSON.parse(entry.workflow) : null;
  }

  async create_workflow(input: any) {
    const workflow = {
      id: crypto.randomUUID(),
      name: input.name,
      description: input.description,
      workflowConfig: input.workflowConfig,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await db.createWorkflow(workflow.id, JSON.stringify(workflow));
    return workflow;
  }

  async update_workflow(id: string, input: any) {
    const entry = await db.getWorkflow(id);
    if (!entry) {
      throw new Error(`Workflow with id ${id} not found`);
    }

    const workflow = JSON.parse(entry.workflow);
    const updatedWorkflow = {
      ...workflow,
      name: input.name || workflow.name,
      description: input.description || workflow.description,
      workflowConfig: input.workflowConfig || workflow.workflowConfig,
      updatedAt: new Date().toISOString(),
    };

    await db.updateWorkflow(id, JSON.stringify(updatedWorkflow));
    return updatedWorkflow;
  }

  async delete_workflow(id: string) {
    await db.deleteWorkflow(id);
    return true;
  }

  async list_workflow_runs(
    workflowId: string,
    status?: string,
    startDate?: string,
    endDate?: string
  ): Promise<WorkflowRun[]> {
    const runs = await db.listWorkflowRuns(workflowId);
    return runs
      .filter((entry) => {
        if (status && map_run_status(entry.run.status) !== status) return false;
        if (startDate && entry.run.startedAt < startDate) return false;
        if (endDate && entry.run.startedAt > endDate) return false;
        return true;
      })
      .map((entry) => map_workflow_run(entry.run));
  }

  async get_workflow_run(runId: string): Promise<WorkflowRun | null> {
    const entry = await db.getWorkflowRun(runId);
    return entry?.run ? map_workflow_run(entry.run) : null;
  }
}

export const workflow_service = new WorkflowService();
