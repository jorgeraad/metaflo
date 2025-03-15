import {
  DatabaseInterface,
  WorkflowEntry,
  WorkflowRunEntry,
  TaskRunEntry,
} from "../database";
import { WorkflowRun, TaskRun } from "../../../../shared/types";

/**
 * An in-memory implementation of the DatabaseInterface.
 * Useful for testing or lightweight usage.
 * Note: Data is not persisted and will be lost when the application restarts.
 */
export class InMemoryDatabase implements DatabaseInterface {
  private workflows: Map<string, WorkflowEntry>;
  private workflowRuns: Map<string, WorkflowRunEntry>;
  private taskRuns: Map<string, TaskRunEntry>;

  constructor() {
    this.workflows = new Map();
    this.workflowRuns = new Map();
    this.taskRuns = new Map();
  }

  async initialize(): Promise<void> {
    // Nothing to initialize for in-memory database
  }

  async createWorkflow(
    id: string,
    workflowConfig: string
  ): Promise<WorkflowEntry> {
    if (this.workflows.has(id)) {
      throw new Error(`Workflow with ID ${id} already exists`);
    }

    // Validate that the workflow JSON contains an ID field
    try {
      const workflowData = JSON.parse(workflowConfig);
      if (!workflowData.id) {
        throw new Error("Workflow configuration must contain an 'id' field");
      }
      // Ensure the ID in the JSON matches the provided ID
      if (workflowData.id !== id) {
        console.warn(
          `Workflow ID in JSON (${workflowData.id}) does not match the provided ID (${id}). Using provided ID.`
        );
        // Update the ID in the JSON to match the provided ID
        workflowData.id = id;
        workflowConfig = JSON.stringify(workflowData);
      }
    } catch (error) {
      if (error instanceof SyntaxError) {
        throw new Error("Invalid JSON provided for workflow configuration");
      }
      throw error;
    }

    const now = new Date().toISOString();
    const entry: WorkflowEntry = {
      id,
      createdAt: now,
      modifiedAt: now,
      workflow: workflowConfig,
    };

    this.workflows.set(id, entry);
    return entry;
  }

  async updateWorkflow(
    id: string,
    workflowConfig: string
  ): Promise<WorkflowEntry> {
    const existing = this.workflows.get(id);
    if (!existing) {
      throw new Error(`Workflow with ID ${id} not found`);
    }

    // Validate that the workflow JSON contains an ID field
    try {
      const workflowData = JSON.parse(workflowConfig);
      if (!workflowData.id) {
        throw new Error("Workflow configuration must contain an 'id' field");
      }
      // Ensure the ID in the JSON matches the provided ID
      if (workflowData.id !== id) {
        console.warn(
          `Workflow ID in JSON (${workflowData.id}) does not match the provided ID (${id}). Using provided ID.`
        );
        // Update the ID in the JSON to match the provided ID
        workflowData.id = id;
        workflowConfig = JSON.stringify(workflowData);
      }
    } catch (error) {
      if (error instanceof SyntaxError) {
        throw new Error("Invalid JSON provided for workflow configuration");
      }
      throw error;
    }

    const entry: WorkflowEntry = {
      ...existing,
      modifiedAt: new Date().toISOString(),
      workflow: workflowConfig,
    };

    this.workflows.set(id, entry);
    return entry;
  }

  async deleteWorkflow(id: string): Promise<void> {
    if (!this.workflows.has(id)) {
      throw new Error(`Workflow with ID ${id} not found`);
    }

    this.workflows.delete(id);
  }

  async getWorkflow(id: string): Promise<WorkflowEntry | null> {
    return this.workflows.get(id) || null;
  }

  async listWorkflows(): Promise<WorkflowEntry[]> {
    return Array.from(this.workflows.values());
  }

  async createWorkflowRun(
    id: string,
    workflowId: string,
    run: WorkflowRun
  ): Promise<WorkflowRunEntry> {
    if (this.workflowRuns.has(id)) {
      throw new Error(`WorkflowRun with ID ${id} already exists`);
    }

    const entry: WorkflowRunEntry = {
      id,
      workflowId,
      createdAt: new Date().toISOString(),
      run,
    };

    this.workflowRuns.set(id, entry);
    return entry;
  }

  async updateWorkflowRun(
    id: string,
    run: WorkflowRun
  ): Promise<WorkflowRunEntry> {
    const existing = this.workflowRuns.get(id);
    if (!existing) {
      throw new Error(`WorkflowRun with ID ${id} not found`);
    }

    const entry: WorkflowRunEntry = {
      ...existing,
      run,
    };

    this.workflowRuns.set(id, entry);
    return entry;
  }

  async getWorkflowRun(id: string): Promise<WorkflowRunEntry | null> {
    return this.workflowRuns.get(id) || null;
  }

  async listWorkflowRuns(workflowId: string): Promise<WorkflowRunEntry[]> {
    return Array.from(this.workflowRuns.values()).filter(
      (entry) => entry.workflowId === workflowId
    );
  }

  async createTaskRun(
    id: string,
    workflowRunId: string,
    taskId: string,
    run: TaskRun
  ): Promise<TaskRunEntry> {
    if (this.taskRuns.has(id)) {
      throw new Error(`TaskRun with ID ${id} already exists`);
    }

    const entry: TaskRunEntry = {
      id,
      workflowRunId,
      taskId,
      createdAt: new Date().toISOString(),
      run,
    };

    this.taskRuns.set(id, entry);
    return entry;
  }

  async updateTaskRun(id: string, run: TaskRun): Promise<TaskRunEntry> {
    const existing = this.taskRuns.get(id);
    if (!existing) {
      throw new Error(`TaskRun with ID ${id} not found`);
    }

    const entry: TaskRunEntry = {
      ...existing,
      run,
    };

    this.taskRuns.set(id, entry);
    return entry;
  }

  async getTaskRun(id: string): Promise<TaskRunEntry | null> {
    return this.taskRuns.get(id) || null;
  }

  async listTaskRuns(workflowRunId: string): Promise<TaskRunEntry[]> {
    return Array.from(this.taskRuns.values()).filter(
      (entry) => entry.workflowRunId === workflowRunId
    );
  }
}
