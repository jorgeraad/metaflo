import { WorkflowRun, TaskRun } from "../../../shared/types";
import * as path from "path";

// Import database implementations
import { JsonFileDatabase } from "./databases/json_file_database";
import { InMemoryDatabase } from "./databases/in_memory_database";

// Define the common entities used across all database implementations
export interface WorkflowEntry {
  id: string;
  createdAt: string;
  modifiedAt: string;
  workflow: string; // JSON serialized workflow
}

export interface WorkflowRunEntry {
  id: string;
  workflowId: string;
  createdAt: string;
  run: WorkflowRun;
}

export interface TaskRunEntry {
  id: string;
  workflowRunId: string;
  taskId: string;
  createdAt: string;
  run: TaskRun;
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
  ): Promise<WorkflowRunEntry>;
  updateWorkflowRun(id: string, run: WorkflowRun): Promise<WorkflowRunEntry>;
  getWorkflowRun(id: string): Promise<WorkflowRunEntry | null>;
  listWorkflowRuns(workflowId: string): Promise<WorkflowRunEntry[]>;

  // Task run operations
  createTaskRun(
    id: string,
    workflowRunId: string,
    taskId: string,
    run: TaskRun
  ): Promise<TaskRunEntry>;
  updateTaskRun(id: string, run: TaskRun): Promise<TaskRunEntry>;
  getTaskRun(id: string): Promise<TaskRunEntry | null>;
  listTaskRuns(workflowRunId: string): Promise<TaskRunEntry[]>;
}

// Re-export the database implementations for convenience
export { JsonFileDatabase } from "./databases/json_file_database";
export { InMemoryDatabase } from "./databases/in_memory_database";

// Database factory for creating and configuring database instances
export enum DatabaseType {
  JSON_FILE = "json-file",
  IN_MEMORY = "in-memory",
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
      case DatabaseType.JSON_FILE:
        return new JsonFileDatabase(config.jsonFilePath);
      case DatabaseType.IN_MEMORY:
        return new InMemoryDatabase();
      case DatabaseType.POSTGRES:
        // Lazy-load the PostgresDatabase to avoid loading the dependency if not used
        const { PostgresDatabase } = require("./databases/postgresql_database");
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
    case "json-file":
      return DatabaseType.JSON_FILE;
    case "in-memory":
      return DatabaseType.IN_MEMORY;
    case "postgres":
      return DatabaseType.POSTGRES;
    default:
      console.warn(
        `Unknown database type: ${dbType}, using JSON_FILE as fallback`
      );
      return DatabaseType.JSON_FILE;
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
