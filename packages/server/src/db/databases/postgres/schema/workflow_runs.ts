import { pgTable, text, timestamp, json, index } from "drizzle-orm/pg-core";
import { workflows } from "./workflows";

// Define Drizzle schema for workflow runs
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
  (table) => [
    index("idx_workflow_runs_workflow_id").on(table.workflowId),
    index("idx_workflow_runs_status").on(table.status),
    index("idx_workflow_runs_completed_at").on(table.completedAt),
    { ifNotExists: true },
  ]
);

// Define types for our table
export type WorkflowRunDb = typeof workflowRuns.$inferSelect;
export type WorkflowRunInsert = typeof workflowRuns.$inferInsert;
