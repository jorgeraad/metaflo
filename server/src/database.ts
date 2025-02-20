import { WorkflowRun, TaskRun } from '../../shared/types';

interface WorkflowEntry {
    id: string;
    createdAt: string;
    modifiedAt: string;
    workflow: string; // JSON serialized workflow
}

interface WorkflowRunEntry {
    id: string;
    workflowId: string;
    createdAt: string;
    run: WorkflowRun;
}

interface TaskRunEntry {
    id: string;
    workflowRunId: string;
    taskId: string;
    createdAt: string;
    run: TaskRun;
}

export class Database {
    private workflows: Map<string, WorkflowEntry>;
    private workflowRuns: Map<string, WorkflowRunEntry>;
    private taskRuns: Map<string, TaskRunEntry>;

    constructor() {
        this.workflows = new Map();
        this.workflowRuns = new Map();
        this.taskRuns = new Map();
    }

    async createWorkflow(id: string, workflowConfig: string): Promise<WorkflowEntry> {
        if (this.workflows.has(id)) {
            throw new Error(`Workflow with ID ${id} already exists`);
        }

        const now = new Date().toISOString();
        const entry: WorkflowEntry = {
            id,
            createdAt: now,
            modifiedAt: now,
            workflow: workflowConfig
        };

        this.workflows.set(id, entry);
        return entry;
    }

    async updateWorkflow(id: string, workflowConfig: string): Promise<WorkflowEntry> {
        const existing = this.workflows.get(id);
        if (!existing) {
            throw new Error(`Workflow with ID ${id} not found`);
        }

        const entry: WorkflowEntry = {
            ...existing,
            modifiedAt: new Date().toISOString(),
            workflow: workflowConfig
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

    // Workflow Run methods
    async createWorkflowRun(id: string, workflowId: string, run: WorkflowRun): Promise<WorkflowRunEntry> {
        if (this.workflowRuns.has(id)) {
            throw new Error(`WorkflowRun with ID ${id} already exists`);
        }

        const entry: WorkflowRunEntry = {
            id,
            workflowId,
            createdAt: new Date().toISOString(),
            run
        };

        this.workflowRuns.set(id, entry);
        return entry;
    }

    async updateWorkflowRun(id: string, run: WorkflowRun): Promise<WorkflowRunEntry> {
        const existing = this.workflowRuns.get(id);
        if (!existing) {
            throw new Error(`WorkflowRun with ID ${id} not found`);
        }

        const entry: WorkflowRunEntry = {
            ...existing,
            run
        };

        this.workflowRuns.set(id, entry);
        return entry;
    }

    async getWorkflowRun(id: string): Promise<WorkflowRunEntry | null> {
        return this.workflowRuns.get(id) || null;
    }

    async listWorkflowRuns(workflowId: string): Promise<WorkflowRunEntry[]> {
        return Array.from(this.workflowRuns.values())
            .filter(entry => entry.workflowId === workflowId);
    }

    // Task Run methods
    async createTaskRun(id: string, workflowRunId: string, taskId: string, run: TaskRun): Promise<TaskRunEntry> {
        if (this.taskRuns.has(id)) {
            throw new Error(`TaskRun with ID ${id} already exists`);
        }

        const entry: TaskRunEntry = {
            id,
            workflowRunId,
            taskId,
            createdAt: new Date().toISOString(),
            run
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
            run
        };

        this.taskRuns.set(id, entry);
        return entry;
    }

    async getTaskRun(id: string): Promise<TaskRunEntry | null> {
        return this.taskRuns.get(id) || null;
    }

    async listTaskRuns(workflowRunId: string): Promise<TaskRunEntry[]> {
        return Array.from(this.taskRuns.values())
            .filter(entry => entry.workflowRunId === workflowRunId);
    }
}

// Export a singleton instance
export const db = new Database();