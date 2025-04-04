import { TaskRun, TaskStatus } from "../../../shared/types";
import * as path from "path";
import { PostgresDatabase } from "./databases/postgres/postgresql_database";
import logger from "../lib/logger";

// Create a database-specific logger
const dbLogger = logger.child({ component: "Database" });

// Define the common entities used across all database implementations
export interface WorkflowEntry {
  id: string;
  createdAt: string;
  modifiedAt: string;
  workflow: string; // JSON serialized workflow
}

// Define the database interface that all implementations must implement
export interface DatabaseInterface {
  initialize(): Promise<void>;

  // Workflow operations
  createWorkflow(id: string, workflowConfig: string): Promise<WorkflowEntry>;
  updateWorkflow(id: string, workflowConfig: string): Promise<WorkflowEntry>;
  deleteWorkflow(id: string): Promise<void>;
  getWorkflow(id: string): Promise<WorkflowEntry | null>;
  listWorkflows(): Promise<WorkflowEntry[]>;

  // Task run operations - consolidated to handle both workflow runs and task runs
  createTaskRun(
    id: string,
    rootTaskRunId: string,
    taskId: string,
    run: TaskRun,
    parentTaskRunId?: string
  ): Promise<TaskRun>;
  updateTaskRun(id: string, run: TaskRun): Promise<TaskRun>;
  getTaskRun(id: string): Promise<TaskRun | null>;
  listTaskRuns(rootTaskRunId: string): Promise<TaskRun[]>;
  getTaskRunsByParent(parentTaskRunId: string): Promise<TaskRun[]>;

  // For backward compatibility during migration - these will be removed later
  createWorkflowRun(id: string, workflowId: string, run: any): Promise<any>;
  updateWorkflowRun(id: string, run: any): Promise<any>;
  getWorkflowRun(id: string): Promise<any | null>;
  listWorkflowRuns(workflowId: string): Promise<any[]>;
}

// Database factory for creating and configuring database instances
export enum DatabaseType {
  POSTGRES = "postgres",
}

interface DatabaseConfig {
  type: DatabaseType;
  jsonFilePath?: string;
  postgresConnectionString?: string;
}

export class DatabaseFactory {
  static createDatabase(config: DatabaseConfig): DatabaseInterface {
    switch (config.type) {
      case DatabaseType.POSTGRES:
        // Lazy-load the PostgresDatabase to avoid loading the dependency if not used
        if (!config.postgresConnectionString) {
          throw new Error(
            "PostgreSQL connection string is required for postgres database type"
          );
        }
        return new PostgresDatabase(config.postgresConnectionString);
      default:
        throw new Error(`Unknown database type: ${config.type}`);
    }
  }
}

// Create and export a singleton instance
// Load database configuration from environment variables
const getDatabaseType = (): DatabaseType => {
  const dbType = process.env.DATABASE_TYPE || "json-file";
  switch (dbType) {
    case "postgres":
      return DatabaseType.POSTGRES;
    default:
      dbLogger.warn(
        { dbType },
        `Unknown database type: ${dbType}, using JSON_FILE as fallback`
      );
      return DatabaseType.POSTGRES;
  }
};

const databaseConfig: DatabaseConfig = {
  type: getDatabaseType(),
  jsonFilePath: process.env.JSON_DB_PATH || path.join(__dirname, "./db.json"),
  postgresConnectionString:
    process.env.DATABASE_URL || process.env.POSTGRES_CONNECTION_STRING,
};

export const db = DatabaseFactory.createDatabase(databaseConfig);
// Initialize the database when the module is imported
db.initialize().catch((error) => {
  dbLogger.error({ err: error }, "Error initializing database");
});
