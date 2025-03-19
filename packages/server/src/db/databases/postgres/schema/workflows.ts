import { pgTable, text, timestamp, json, index } from "drizzle-orm/pg-core";

// Define Drizzle schema for workflows
export const workflows = pgTable(
  "workflows",
  {
    id: text("id").primaryKey(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
    modifiedAt: timestamp("modified_at", { withTimezone: true }).notNull(),
    workflow: json("workflow").notNull(), // Storing workflow as JSON
  },
  (table) => {
    return {
      ifNotExists: true,
    };
  }
);

// Define types for our table
export type WorkflowDb = typeof workflows.$inferSelect;
export type WorkflowInsert = typeof workflows.$inferInsert;
