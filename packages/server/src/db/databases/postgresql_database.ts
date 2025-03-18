import { DatabaseInterface, WorkflowEntry } from "../database";
import { WorkflowRun, TaskRun, RunStatus, TaskStatus } from "shared/types";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import {
  pgTable,
  serial,
  text,
  timestamp,
  json,
  varchar,
  index,
} from "drizzle-orm/pg-core";

// Define Drizzle schema
export const workflows = pgTable(
  "workflows",
  {
    id: text("id").primaryKey(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
    modifiedAt: timestamp("modified_at", { withTimezone: true }).notNull(),
    workflow: json("workflow").notNull(), // Storing workflow as JSON instead of text
  },
  (table) => ({
    ifNotExists: true,
  })
);

export const workflowRuns = pgTable(
  "workflow_runs",
  {
    id: text("id").primaryKey(),
    workflowId: text("workflow_id")
      .notNull()
      .references(() => workflows.id, { onDelete: "cascade" }),
    status: text("status").notNull(), // Enum: RUNNING, COMPLETED, FAILED
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    output: json("output"),
    error: json("error"),
    additionalData: json("additional_data"),
  },
  (table) => ({
    workflowIdIdx: index("idx_workflow_runs_workflow_id").on(table.workflowId),
    statusIdx: index("idx_workflow_runs_status").on(table.status),
    completedAtIdx: index("idx_workflow_runs_completed_at").on(
      table.completedAt
    ),
    ifNotExists: true,
  })
);

export const taskRuns = pgTable(
  "task_runs",
  {
    id: text("id").primaryKey(),
    workflowRunId: text("workflow_run_id")
      .notNull()
      .references(() => workflowRuns.id, { onDelete: "cascade" }),
    taskId: text("task_id").notNull(),
    status: text("status").notNull(), // Enum: PENDING, RUNNING, COMPLETED, FAILED
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    output: json("output"),
    error: json("error"),
    additionalData: json("additional_data"),
  },
  (table) => ({
    workflowRunIdIdx: index("idx_task_runs_workflow_run_id").on(
      table.workflowRunId
    ),
    taskIdIdx: index("idx_task_runs_task_id").on(table.taskId),
    statusIdx: index("idx_task_runs_status").on(table.status),
    ifNotExists: true,
  })
);

// Define types for our tables
export type WorkflowDb = typeof workflows.$inferSelect;
export type WorkflowInsert = typeof workflows.$inferInsert;
export type WorkflowRunDb = typeof workflowRuns.$inferSelect;
export type WorkflowRunInsert = typeof workflowRuns.$inferInsert;
export type TaskRunDb = typeof taskRuns.$inferSelect;
export type TaskRunInsert = typeof taskRuns.$inferInsert;

/**
 * PostgreSQL database implementation using Drizzle ORM
 */
export class PostgresDatabase implements DatabaseInterface {
  private client: postgres.Sql;
  private db: ReturnType<typeof drizzle>;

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
        console.log("Database migrations completed successfully");
      } else {
        console.log("Skipping migrations during initialization");
      }
    } catch (error) {
      console.error("Error during database initialization:", error);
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

      // Using a transaction to ensure all related records are deleted atomically
      await this.db.transaction(async (tx) => {
        // Delete related task runs first
        await tx
          .delete(taskRuns)
          .where(
            eq(
              taskRuns.workflowRunId,
              tx
                .select({ id: workflowRuns.id })
                .from(workflowRuns)
                .where(eq(workflowRuns.workflowId, id))
                .limit(1)
            )
          );

        // Delete related workflow runs
        await tx.delete(workflowRuns).where(eq(workflowRuns.workflowId, id));

        // Delete the workflow
        const deleted = await tx
          .delete(workflows)
          .where(eq(workflows.id, id))
          .returning();

        if (!deleted.length) {
          throw new Error("Failed to delete workflow");
        }
      });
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

  // Workflow run operations
  async createWorkflowRun(
    id: string,
    workflowId: string,
    run: WorkflowRun
  ): Promise<WorkflowRun> {
    try {
      const now = new Date();

      // Create a new workflow run with properly structured data
      const result = await this.db
        .insert(workflowRuns)
        .values({
          id,
          workflowId,
          status: run.status,
          createdAt: now,
          startedAt: run.startedAt ? new Date(run.startedAt) : now,
          completedAt: run.completedAt ? new Date(run.completedAt) : null,
          output: run.output || null,
          error: run.error || null,
          additionalData: null,
        })
        .returning();

      if (!result.length) {
        throw new Error(`Failed to create workflow run: ${id}`);
      }

      // Return the original run object as expected by the interface
      return run;
    } catch (error) {
      console.error("Error creating workflow run:", error);
      throw error;
    }
  }

  async updateWorkflowRun(id: string, run: WorkflowRun): Promise<WorkflowRun> {
    try {
      // Update the workflow run with structured data
      const result = await this.db
        .update(workflowRuns)
        .set({
          status: run.status,
          startedAt: run.startedAt ? new Date(run.startedAt) : undefined,
          completedAt: run.completedAt ? new Date(run.completedAt) : null,
          output: run.output || null,
          error: run.error || null,
        })
        .where(eq(workflowRuns.id, id))
        .returning();

      if (!result.length) {
        throw new Error(`Failed to update workflow run: ${id}`);
      }

      // Return the updated run object
      return run;
    } catch (error) {
      console.error("Error updating workflow run:", error);
      throw error;
    }
  }

  async getWorkflowRun(id: string): Promise<WorkflowRun | null> {
    try {
      const result = await this.db
        .select()
        .from(workflowRuns)
        .where(eq(workflowRuns.id, id));

      if (!result.length) {
        return null;
      }

      // Fetch associated task runs for this workflow run
      const taskRunsResult = await this.db
        .select()
        .from(taskRuns)
        .where(eq(taskRuns.workflowRunId, id));

      // Build a complete WorkflowRun object from the DB data
      return this.buildWorkflowRunFromDb(result[0], taskRunsResult);
    } catch (error) {
      console.error("Error getting workflow run:", error);
      throw error;
    }
  }

  async listWorkflowRuns(workflowId: string): Promise<WorkflowRun[]> {
    try {
      const result = await this.db
        .select()
        .from(workflowRuns)
        .where(eq(workflowRuns.workflowId, workflowId));

      // For each workflow run, get its associated task runs and build the complete objects
      const workflowRunsList: WorkflowRun[] = [];

      for (const workflowRunDb of result) {
        const taskRunsResult = await this.db
          .select()
          .from(taskRuns)
          .where(eq(taskRuns.workflowRunId, workflowRunDb.id));

        const fullRun = this.buildWorkflowRunFromDb(
          workflowRunDb,
          taskRunsResult
        );
        workflowRunsList.push(fullRun);
      }

      return workflowRunsList;
    } catch (error) {
      console.error("Error listing workflow runs:", error);
      throw error;
    }
  }

  // Task run operations
  async createTaskRun(
    id: string,
    workflowRunId: string,
    taskId: string,
    run: TaskRun
  ): Promise<TaskRun> {
    try {
      const now = new Date();

      // Create a new task run with structured data
      const result = await this.db
        .insert(taskRuns)
        .values({
          id,
          workflowRunId,
          taskId,
          status: run.status,
          createdAt: now,
          startedAt: run.startedAt ? new Date(run.startedAt) : null,
          completedAt: run.completedAt ? new Date(run.completedAt) : null,
          output: run.output || null,
          error: run.error || null,
          additionalData: null,
        })
        .returning();

      if (!result.length) {
        throw new Error(`Failed to create task run: ${id}`);
      }

      // Return the original task run
      return run;
    } catch (error) {
      console.error("Error creating task run:", error);
      throw error;
    }
  }

  async updateTaskRun(id: string, run: TaskRun): Promise<TaskRun> {
    try {
      // Update the task run with structured data
      const result = await this.db
        .update(taskRuns)
        .set({
          status: run.status,
          startedAt: run.startedAt ? new Date(run.startedAt) : null,
          completedAt: run.completedAt ? new Date(run.completedAt) : null,
          output: run.output || null,
          error: run.error || null,
        })
        .where(eq(taskRuns.id, id))
        .returning();

      if (!result.length) {
        throw new Error(`Failed to update task run: ${id}`);
      }

      // Return the updated task run
      return run;
    } catch (error) {
      console.error("Error updating task run:", error);
      throw error;
    }
  }

  async getTaskRun(id: string): Promise<TaskRun | null> {
    try {
      const result = await this.db
        .select()
        .from(taskRuns)
        .where(eq(taskRuns.id, id));

      if (!result.length) {
        return null;
      }

      // Build a TaskRun object from the DB data
      return this.buildTaskRunFromDb(result[0]);
    } catch (error) {
      console.error("Error getting task run:", error);
      throw error;
    }
  }

  async listTaskRuns(workflowRunId: string): Promise<TaskRun[]> {
    try {
      const result = await this.db
        .select()
        .from(taskRuns)
        .where(eq(taskRuns.workflowRunId, workflowRunId));

      return result.map((row) => this.buildTaskRunFromDb(row));
    } catch (error) {
      console.error("Error listing task runs:", error);
      throw error;
    }
  }

  // Helper methods for mapping between DB and interface formats
  private buildWorkflowRunFromDb(
    dbRun: WorkflowRunDb,
    taskRunsData: TaskRunDb[]
  ): WorkflowRun {
    // Build a WorkflowRun object from the DB data
    const run: WorkflowRun = {
      id: dbRun.id,
      workflowId: dbRun.workflowId,
      status: dbRun.status as RunStatus,
      startedAt: dbRun.startedAt?.toISOString(),
      completedAt: dbRun.completedAt?.toISOString(),
      output: dbRun.output || undefined,
      error: dbRun.error as string | undefined,
      tasks: taskRunsData.map((tr) => this.buildTaskRunFromDb(tr)),
    };

    return run;
  }

  private buildTaskRunFromDb(dbRun: TaskRunDb): TaskRun {
    // Build a TaskRun object from the DB data
    const run: TaskRun = {
      id: dbRun.id,
      taskId: dbRun.taskId,
      status: dbRun.status as TaskStatus,
      startedAt: dbRun.startedAt?.toISOString(),
      completedAt: dbRun.completedAt?.toISOString(),
      output: dbRun.output || undefined,
      error: dbRun.error as string | undefined,
    };

    return run;
  }
}
