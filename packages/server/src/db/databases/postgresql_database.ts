import {
  DatabaseInterface,
  WorkflowEntry,
  WorkflowRunEntry,
  TaskRunEntry,
} from "../database";
import { WorkflowRun, TaskRun } from "shared/types";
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
} from "drizzle-orm/pg-core";

// Define Drizzle schema
export const workflows = pgTable("workflows", {
  id: text("id").primaryKey(),
  createdAt: timestamp("created_at").notNull(),
  modifiedAt: timestamp("modified_at").notNull(),
  workflow: json("workflow").notNull(), // Storing workflow as JSON instead of text
});

export const workflowRuns = pgTable("workflow_runs", {
  id: text("id").primaryKey(),
  workflowId: text("workflow_id")
    .notNull()
    .references(() => workflows.id),
  createdAt: timestamp("created_at").notNull(),
  run: json("run").notNull(),
});

export const taskRuns = pgTable("task_runs", {
  id: text("id").primaryKey(),
  workflowRunId: text("workflow_run_id")
    .notNull()
    .references(() => workflowRuns.id),
  taskId: text("task_id").notNull(),
  createdAt: timestamp("created_at").notNull(),
  run: json("run").notNull(),
});

// Define types for our tables
export type Workflow = typeof workflows.$inferSelect;
export type WorkflowInsert = typeof workflows.$inferInsert;
export type WorkflowRuns = typeof workflowRuns.$inferSelect;
export type WorkflowRunsInsert = typeof workflowRuns.$inferInsert;
export type TaskRuns = typeof taskRuns.$inferSelect;
export type TaskRunsInsert = typeof taskRuns.$inferInsert;

/**
 * A PostgreSQL implementation of the DatabaseInterface using Drizzle ORM.
 * This implementation is recommended for production use.
 */
export class PostgresDatabase implements DatabaseInterface {
  private db: ReturnType<typeof drizzle>;
  private migrationClient: postgres.Sql<{}>;
  private connectionString: string;

  constructor(connectionString: string) {
    this.connectionString = connectionString;

    // Create a Postgres client for the database with connection pool limits
    const client = postgres(connectionString, {
      max: 20, // Limiting max connections
      ssl: process.env.NODE_ENV === "production" ? "require" : undefined, // SSL for production
    });

    // Create a separate client for migrations with a single connection
    this.migrationClient = postgres(connectionString, {
      max: 1,
      ssl: process.env.NODE_ENV === "production" ? "require" : undefined,
    });

    // Initialize drizzle with the postgres client
    this.db = drizzle(client, {
      schema: { workflows, workflowRuns, taskRuns },
    });
  }

  async initialize(): Promise<void> {
    try {
      // Run migrations if needed
      await migrate(this.db, {
        migrationsFolder: "./drizzle",
      });
    } catch (error) {
      console.error("Error running migrations:", error);
      // We're still catching the error but re-throwing it to make sure it's not silently ignored
      throw new Error(
        `Failed to initialize database: ${(error as Error).message}`
      );
    }
  }

  /**
   * Creates a new workflow entry in the database
   */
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

  async createWorkflowRun(
    id: string,
    workflowId: string,
    run: WorkflowRun
  ): Promise<WorkflowRunEntry> {
    try {
      const now = new Date();

      const inserted = await this.db
        .insert(workflowRuns)
        .values({
          id,
          workflowId,
          createdAt: now,
          run,
        })
        .returning();

      if (!inserted.length) {
        throw new Error("Failed to insert workflow run, no rows returned");
      }

      const row = inserted[0];
      return {
        id: row.id,
        workflowId: row.workflowId,
        createdAt: row.createdAt.toISOString(),
        run: row.run as WorkflowRun,
      };
    } catch (error) {
      console.error("Error creating workflow run:", error);
      throw new Error(
        `Failed to create workflow run: ${(error as Error).message}`
      );
    }
  }

  async updateWorkflowRun(
    id: string,
    run: WorkflowRun
  ): Promise<WorkflowRunEntry> {
    try {
      const updated = await this.db
        .update(workflowRuns)
        .set({ run })
        .where(eq(workflowRuns.id, id))
        .returning();

      if (!updated.length) {
        throw new Error(`WorkflowRun with ID ${id} not found`);
      }

      const row = updated[0];
      return {
        id: row.id,
        workflowId: row.workflowId,
        createdAt: row.createdAt.toISOString(),
        run: row.run as WorkflowRun,
      };
    } catch (error) {
      console.error("Error updating workflow run:", error);
      throw new Error(
        `Failed to update workflow run: ${(error as Error).message}`
      );
    }
  }

  async getWorkflowRun(id: string): Promise<WorkflowRunEntry | null> {
    try {
      const results = await this.db
        .select()
        .from(workflowRuns)
        .where(eq(workflowRuns.id, id));

      if (results.length === 0) {
        return null;
      }

      const row = results[0];
      return {
        id: row.id,
        workflowId: row.workflowId,
        createdAt: row.createdAt.toISOString(),
        run: row.run as WorkflowRun,
      };
    } catch (error) {
      console.error("Error retrieving workflow run:", error);
      throw new Error(
        `Failed to retrieve workflow run: ${(error as Error).message}`
      );
    }
  }

  async listWorkflowRuns(workflowId: string): Promise<WorkflowRunEntry[]> {
    try {
      const results = await this.db
        .select()
        .from(workflowRuns)
        .where(eq(workflowRuns.workflowId, workflowId));

      return results.map((row) => ({
        id: row.id,
        workflowId: row.workflowId,
        createdAt: row.createdAt.toISOString(),
        run: row.run as WorkflowRun,
      }));
    } catch (error) {
      console.error("Error listing workflow runs:", error);
      throw new Error(
        `Failed to list workflow runs: ${(error as Error).message}`
      );
    }
  }

  async createTaskRun(
    id: string,
    workflowRunId: string,
    taskId: string,
    run: TaskRun
  ): Promise<TaskRunEntry> {
    try {
      const now = new Date();

      const inserted = await this.db
        .insert(taskRuns)
        .values({
          id,
          workflowRunId,
          taskId,
          createdAt: now,
          run,
        })
        .returning();

      if (!inserted.length) {
        throw new Error("Failed to insert task run, no rows returned");
      }

      const row = inserted[0];
      return {
        id: row.id,
        workflowRunId: row.workflowRunId,
        taskId: row.taskId,
        createdAt: row.createdAt.toISOString(),
        run: row.run as TaskRun,
      };
    } catch (error) {
      console.error("Error creating task run:", error);
      throw new Error(`Failed to create task run: ${(error as Error).message}`);
    }
  }

  async updateTaskRun(id: string, run: TaskRun): Promise<TaskRunEntry> {
    try {
      const updated = await this.db
        .update(taskRuns)
        .set({ run })
        .where(eq(taskRuns.id, id))
        .returning();

      if (!updated.length) {
        throw new Error(`TaskRun with ID ${id} not found`);
      }

      const row = updated[0];
      return {
        id: row.id,
        workflowRunId: row.workflowRunId,
        taskId: row.taskId,
        createdAt: row.createdAt.toISOString(),
        run: row.run as TaskRun,
      };
    } catch (error) {
      console.error("Error updating task run:", error);
      throw new Error(`Failed to update task run: ${(error as Error).message}`);
    }
  }

  async getTaskRun(id: string): Promise<TaskRunEntry | null> {
    try {
      const results = await this.db
        .select()
        .from(taskRuns)
        .where(eq(taskRuns.id, id));

      if (results.length === 0) {
        return null;
      }

      const row = results[0];
      return {
        id: row.id,
        workflowRunId: row.workflowRunId,
        taskId: row.taskId,
        createdAt: row.createdAt.toISOString(),
        run: row.run as TaskRun,
      };
    } catch (error) {
      console.error("Error retrieving task run:", error);
      throw new Error(
        `Failed to retrieve task run: ${(error as Error).message}`
      );
    }
  }

  async listTaskRuns(workflowRunId: string): Promise<TaskRunEntry[]> {
    try {
      const results = await this.db
        .select()
        .from(taskRuns)
        .where(eq(taskRuns.workflowRunId, workflowRunId));

      return results.map((row) => ({
        id: row.id,
        workflowRunId: row.workflowRunId,
        taskId: row.taskId,
        createdAt: row.createdAt.toISOString(),
        run: row.run as TaskRun,
      }));
    } catch (error) {
      console.error("Error listing task runs:", error);
      throw new Error(`Failed to list task runs: ${(error as Error).message}`);
    }
  }
}
