import { DatabaseInterface, WorkflowEntry } from "../../database";
import { TaskRun, TaskStatus, TaskType } from "../../../../../shared/types";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { eq, and, isNull } from "drizzle-orm";
import postgres from "postgres";
import logger from "../../../lib/logger";

// Import schema from separate files
import { workflows, taskRuns, TaskRunDb, TaskRunInsert } from "./schema";

/**
 * PostgreSQL database implementation using Drizzle ORM
 */
export class PostgresDatabase implements DatabaseInterface {
  private client: postgres.Sql;
  private db: ReturnType<typeof drizzle>;
  private logger = logger.child({ component: "PostgresDatabase" });

  constructor(connectionString: string) {
    this.client = postgres(connectionString);
    this.db = drizzle(this.client);
  }

  /**
   * Initialize the database and optionally run migrations
   * @param options Configuration options for initialization
   */
  async initialize(options: { runMigrations?: boolean } = {}): Promise<void> {
    try {
      if (options.runMigrations) {
        await migrate(this.db, { migrationsFolder: "./drizzle" });
        this.logger.info("Database migrations completed successfully");
      } else {
        this.logger.info("Skipping migrations during initialization");
      }
    } catch (error) {
      this.logger.error({ err: error }, "Error during database initialization");
      throw error;
    }
  }

  // Workflow operations
  async createWorkflow(
    id: string,
    workflowConfig: string
  ): Promise<WorkflowEntry> {
    try {
      const now = new Date();

      const inserted = await this.db
        .insert(workflows)
        .values({
          id,
          createdAt: now,
          modifiedAt: now,
          workflow: JSON.parse(workflowConfig), // Parse as JSON since we're storing as JSON type
        })
        .returning();

      if (!inserted.length) {
        throw new Error("Failed to insert workflow, no rows returned");
      }

      const row = inserted[0];
      return {
        id: row.id,
        createdAt: row.createdAt.toISOString(),
        modifiedAt: row.modifiedAt.toISOString(),
        workflow: JSON.stringify(row.workflow), // Convert back to string to match interface
      };
    } catch (error) {
      console.error("Error creating workflow:", error);
      throw new Error(`Failed to create workflow: ${(error as Error).message}`);
    }
  }

  async updateWorkflow(
    id: string,
    workflowConfig: string
  ): Promise<WorkflowEntry> {
    try {
      // First check if workflow exists
      const existingWorkflows = await this.db
        .select()
        .from(workflows)
        .where(eq(workflows.id, id));

      if (existingWorkflows.length === 0) {
        throw new Error(`Workflow with ID ${id} not found`);
      }

      const now = new Date();

      const updated = await this.db
        .update(workflows)
        .set({
          modifiedAt: now,
          workflow: JSON.parse(workflowConfig),
        })
        .where(eq(workflows.id, id))
        .returning();

      if (!updated.length) {
        throw new Error("Failed to update workflow, no rows returned");
      }

      const row = updated[0];
      return {
        id: row.id,
        createdAt: row.createdAt.toISOString(),
        modifiedAt: row.modifiedAt.toISOString(),
        workflow: JSON.stringify(row.workflow),
      };
    } catch (error) {
      console.error("Error updating workflow:", error);
      throw new Error(`Failed to update workflow: ${(error as Error).message}`);
    }
  }

  async getWorkflow(id: string): Promise<WorkflowEntry | null> {
    try {
      const results = await this.db
        .select()
        .from(workflows)
        .where(eq(workflows.id, id));

      if (results.length === 0) {
        return null;
      }

      const row = results[0];
      return {
        id: row.id,
        createdAt: row.createdAt.toISOString(),
        modifiedAt: row.modifiedAt.toISOString(),
        workflow: JSON.stringify(row.workflow),
      };
    } catch (error) {
      console.error("Error retrieving workflow:", error);
      throw new Error(
        `Failed to retrieve workflow: ${(error as Error).message}`
      );
    }
  }

  async deleteWorkflow(id: string): Promise<void> {
    try {
      // First check if workflow exists
      const existingWorkflows = await this.db
        .select()
        .from(workflows)
        .where(eq(workflows.id, id));

      if (existingWorkflows.length === 0) {
        throw new Error(`Workflow with ID ${id} not found`);
      }

      // Delete the workflow
      const deleted = await this.db
        .delete(workflows)
        .where(eq(workflows.id, id))
        .returning();

      if (!deleted.length) {
        throw new Error("Failed to delete workflow");
      }
    } catch (error) {
      console.error("Error deleting workflow:", error);
      throw new Error(`Failed to delete workflow: ${(error as Error).message}`);
    }
  }

  async listWorkflows(): Promise<WorkflowEntry[]> {
    try {
      const results = await this.db.select().from(workflows);

      return results.map((row) => ({
        id: row.id,
        createdAt: row.createdAt.toISOString(),
        modifiedAt: row.modifiedAt.toISOString(),
        workflow: JSON.stringify(row.workflow),
      }));
    } catch (error) {
      console.error("Error listing workflows:", error);
      throw new Error(`Failed to list workflows: ${(error as Error).message}`);
    }
  }

  // CONSOLIDATED TASK RUN OPERATIONS

  /**
   * Create a new task run
   */
  async createTaskRun(
    id: string,
    rootTaskRunId: string,
    taskId: string,
    run: TaskRun,
    parentTaskRunId?: string
  ): Promise<TaskRun> {
    try {
      const now = new Date();

      const taskRunInsert: TaskRunInsert = {
        id,
        taskId,
        taskType: run.taskType,
        rootTaskRunId,
        parentTaskRunId,
        status: run.status,
        createdAt: now,
        startedAt: run.startedAt ? new Date(run.startedAt) : undefined,
        completedAt: run.completedAt ? new Date(run.completedAt) : undefined,
        output: run.output,
        error: run.error,
        additionalData: {},
      };

      const inserted = await this.db
        .insert(taskRuns)
        .values(taskRunInsert)
        .returning();

      if (!inserted.length) {
        throw new Error("Failed to insert task run, no rows returned");
      }

      return this.buildTaskRunFromDb(inserted[0]);
    } catch (error) {
      console.error("Error creating task run:", error);
      throw new Error(`Failed to create task run: ${(error as Error).message}`);
    }
  }

  /**
   * Update an existing task run
   */
  async updateTaskRun(id: string, run: TaskRun): Promise<TaskRun> {
    try {
      const updated = await this.db
        .update(taskRuns)
        .set({
          status: run.status,
          startedAt: run.startedAt ? new Date(run.startedAt) : undefined,
          completedAt: run.completedAt ? new Date(run.completedAt) : undefined,
          output: run.output,
          error: run.error,
        })
        .where(eq(taskRuns.id, id))
        .returning();

      if (!updated.length) {
        throw new Error(`Task run with ID ${id} not found`);
      }

      return this.buildTaskRunFromDb(updated[0]);
    } catch (error) {
      console.error("Error updating task run:", error);
      throw new Error(`Failed to update task run: ${(error as Error).message}`);
    }
  }

  /**
   * Get a task run by ID
   */
  async getTaskRun(id: string): Promise<TaskRun | null> {
    try {
      const results = await this.db
        .select()
        .from(taskRuns)
        .where(eq(taskRuns.id, id));

      if (results.length === 0) {
        return null;
      }

      return this.buildTaskRunFromDb(results[0]);
    } catch (error) {
      console.error("Error retrieving task run:", error);
      throw new Error(
        `Failed to retrieve task run: ${(error as Error).message}`
      );
    }
  }

  /**
   * List all task runs for a given root task run ID
   */
  async listTaskRuns(rootTaskRunId: string): Promise<TaskRun[]> {
    try {
      const results = await this.db
        .select()
        .from(taskRuns)
        .where(eq(taskRuns.rootTaskRunId, rootTaskRunId));

      return results.map((row) => this.buildTaskRunFromDb(row));
    } catch (error) {
      console.error("Error listing task runs:", error);
      throw new Error(`Failed to list task runs: ${(error as Error).message}`);
    }
  }

  /**
   * List all root task runs (workflow runs)
   */
  async listRootTaskRuns(): Promise<TaskRun[]> {
    try {
      const results = await this.db
        .select()
        .from(taskRuns)
        .where(isNull(taskRuns.parentTaskRunId));

      return results.map((row) => this.buildTaskRunFromDb(row));
    } catch (error) {
      console.error("Error listing root task runs:", error);
      throw new Error(
        `Failed to list root task runs: ${(error as Error).message}`
      );
    }
  }

  /**
   * Get all task runs with a specific parent task run ID
   */
  async getTaskRunsByParent(parentTaskRunId: string): Promise<TaskRun[]> {
    try {
      const results = await this.db
        .select()
        .from(taskRuns)
        .where(eq(taskRuns.parentTaskRunId, parentTaskRunId));

      return results.map((row) => this.buildTaskRunFromDb(row));
    } catch (error) {
      console.error("Error getting task runs by parent:", error);
      throw new Error(
        `Failed to get task runs by parent: ${(error as Error).message}`
      );
    }
  }

  /**
   * Convert a task run from the database schema to the API schema
   */
  private buildTaskRunFromDb(dbRun: TaskRunDb): TaskRun {
    return {
      id: dbRun.id,
      taskId: dbRun.taskId,
      taskType: dbRun.taskType as TaskType,
      status: dbRun.status as TaskStatus,
      startedAt: dbRun.startedAt?.toISOString(),
      completedAt: dbRun.completedAt?.toISOString(),
      parentTaskRunId: dbRun.parentTaskRunId || undefined,
      rootTaskRunId: dbRun.rootTaskRunId,
      output: dbRun.output,
      error: dbRun.error as string | undefined,
    };
  }

  // LEGACY WORKFLOW RUN OPERATIONS - TO BE REMOVED AFTER MIGRATION

  async createWorkflowRun(
    id: string,
    workflowId: string,
    run: any
  ): Promise<any> {
    // Create a root task run instead
    const taskRun: TaskRun = {
      id,
      taskId: workflowId,
      taskType: TaskType.WORKFLOW,
      status: run.status,
      startedAt: run.startedAt,
      completedAt: run.completedAt,
      output: run.output,
      error: run.error,
      rootTaskRunId: id, // Self-reference for root task
      parentTaskRunId: undefined, // No parent for root task
    };

    return this.createTaskRun(id, id, workflowId, taskRun);
  }

  async updateWorkflowRun(id: string, run: any): Promise<any> {
    // Get the task run and update it
    const taskRun = await this.getTaskRun(id);
    if (!taskRun) {
      throw new Error(`Workflow run with ID ${id} not found`);
    }

    taskRun.status = run.status;
    taskRun.completedAt = run.completedAt;
    taskRun.output = run.output;
    taskRun.error = run.error;

    return this.updateTaskRun(id, taskRun);
  }

  async getWorkflowRun(id: string): Promise<any | null> {
    // Get the root task run
    return this.getTaskRun(id);
  }

  async listWorkflowRuns(workflowId: string): Promise<any[]> {
    try {
      const results = await this.db
        .select()
        .from(taskRuns)
        .where(
          and(eq(taskRuns.taskId, workflowId), isNull(taskRuns.parentTaskRunId))
        );

      return results.map((row) => this.buildTaskRunFromDb(row));
    } catch (error) {
      console.error("Error listing workflow runs:", error);
      throw new Error(
        `Failed to list workflow runs: ${(error as Error).message}`
      );
    }
  }
}
