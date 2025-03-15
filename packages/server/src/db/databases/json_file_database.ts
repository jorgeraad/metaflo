import {
  DatabaseInterface,
  WorkflowEntry,
  WorkflowRunEntry,
  TaskRunEntry,
} from "../database";
import { WorkflowRun, TaskRun } from "../../../../shared/types";
import * as fs from "fs/promises";
import * as path from "path";

// Define the database state interface needed for JSON serialization
interface DatabaseState {
  workflows: Record<string, WorkflowEntry>;
  workflowRuns: Record<string, WorkflowRunEntry>;
  taskRuns: Record<string, TaskRunEntry>;
}

/**
 * A JSON file based implementation of the DatabaseInterface.
 * Stores all data in a JSON file on disk.
 */
export class JsonFileDatabase implements DatabaseInterface {
  private workflows: Map<string, WorkflowEntry>;
  private workflowRuns: Map<string, WorkflowRunEntry>;
  private taskRuns: Map<string, TaskRunEntry>;
  private dbPath: string;

  constructor(dbPath?: string) {
    this.workflows = new Map();
    this.workflowRuns = new Map();
    this.taskRuns = new Map();
    this.dbPath = dbPath || path.join(__dirname, "../db.json");
  }

  private async save(): Promise<void> {
    const state: DatabaseState = {
      workflows: Object.fromEntries(this.workflows),
      workflowRuns: Object.fromEntries(this.workflowRuns),
      taskRuns: Object.fromEntries(this.taskRuns),
    };

    await fs.mkdir(path.dirname(this.dbPath), { recursive: true });
    await fs.writeFile(this.dbPath, JSON.stringify(state, null, 2), "utf-8");
  }

  private async load(): Promise<void> {
    try {
      const content = await fs.readFile(this.dbPath, "utf-8");
      const state = JSON.parse(content) as DatabaseState;

      this.workflows = new Map(Object.entries(state.workflows));
      this.workflowRuns = new Map(Object.entries(state.workflowRuns));
      this.taskRuns = new Map(Object.entries(state.taskRuns));
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "ENOENT") {
        throw err;
      }
      // File doesn't exist yet, using empty state
    }
  }

  // Initialize the database by loading existing data
  async initialize(): Promise<void> {
    await this.load();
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
    await this.save();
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
    await this.save();
    return entry;
  }

  async deleteWorkflow(id: string): Promise<void> {
    if (!this.workflows.has(id)) {
      throw new Error(`Workflow with ID ${id} not found`);
    }

    this.workflows.delete(id);
    await this.save();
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
    await this.save();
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
    await this.save();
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
    await this.save();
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
    await this.save();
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
