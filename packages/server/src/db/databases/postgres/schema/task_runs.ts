import { pgTable, text, timestamp, json, index } from "drizzle-orm/pg-core";
import { workflowRuns } from "./workflow_runs";

// Define Drizzle schema for task runs
export const taskRuns = pgTable(
  "task_runs",
  {
    id: text("id").primaryKey(),
    workflowRunId: text("workflow_run_id")
      .notNull()
      .references(() => workflowRuns.id, { onDelete: "cascade" }),
    taskId: text("task_id").notNull(),
    parentTaskRunId: text("parent_task_run_id"), // No direct self-reference here
    status: text("status").notNull(), // Enum: PENDING, RUNNING, COMPLETED, FAILED
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    output: json("output"),
    error: json("error"),
    additionalData: json("additional_data"),
  },
  (table) => [
    index("idx_task_runs_workflow_run_id").on(table.workflowRunId),
    index("idx_task_runs_task_id").on(table.taskId),
    index("idx_task_runs_status").on(table.status),
    index("idx_task_runs_parent_id").on(table.parentTaskRunId), // Index for parent-child queries
    { ifNotExists: true },
  ]
);

// Define types for our table
export type TaskRunDb = typeof taskRuns.$inferSelect;
export type TaskRunInsert = typeof taskRuns.$inferInsert;
