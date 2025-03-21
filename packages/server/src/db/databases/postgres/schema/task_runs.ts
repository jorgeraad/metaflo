import { pgTable, text, timestamp, json, index } from "drizzle-orm/pg-core";

// Define Drizzle schema for task runs
export const taskRuns = pgTable(
  "task_runs",
  {
    id: text("id").primaryKey(),
    taskId: text("task_id").notNull(),
    taskType: text("task_type").notNull(), // Enum: LLM, SEARCH, WORKFLOW, etc.
    parentTaskRunId: text("parent_task_run_id"), // Self-reference for task hierarchy
    rootTaskRunId: text("root_task_run_id").notNull(), // References top-level task run
    status: text("status").notNull(), // Enum: PENDING, RUNNING, COMPLETED, FAILED
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    output: json("output"),
    error: json("error"),
    additionalData: json("additional_data"),
  },
  (table) => {
    return {
      taskIdIdx: index("idx_task_runs_task_id").on(table.taskId),
      statusIdx: index("idx_task_runs_status").on(table.status),
      parentIdIdx: index("idx_task_runs_parent_id").on(table.parentTaskRunId),
      rootIdIdx: index("idx_task_runs_root_id").on(table.rootTaskRunId),
      ifNotExists: true,
    };
  }
);

// Define types for our table
export type TaskRunDb = typeof taskRuns.$inferSelect;
export type TaskRunInsert = typeof taskRuns.$inferInsert;
