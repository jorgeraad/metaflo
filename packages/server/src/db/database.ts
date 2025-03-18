import { WorkflowRun, TaskRun, RunStatus, TaskStatus } from "shared/types";
import * as path from "path";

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

  // Workflow run operations
  createWorkflowRun(
    id: string,
    workflowId: string,
    run: WorkflowRun
  ): Promise<WorkflowRun>;
  updateWorkflowRun(id: string, run: WorkflowRun): Promise<WorkflowRun>;
  getWorkflowRun(id: string): Promise<WorkflowRun | null>;
  listWorkflowRuns(workflowId: string): Promise<WorkflowRun[]>;

  // Task run operations
  createTaskRun(
    id: string,
    workflowRunId: string,
    taskId: string,
    run: TaskRun,
    parentTaskRunId?: string
  ): Promise<TaskRun>;
  updateTaskRun(id: string, run: TaskRun): Promise<TaskRun>;
  getTaskRun(id: string): Promise<TaskRun | null>;
  listTaskRuns(workflowRunId: string): Promise<TaskRun[]>;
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
        const {
          PostgresDatabase,
        } = require("./databases/postgres/postgresql_database");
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
      console.warn(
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
db.initialize().catch(console.error);
