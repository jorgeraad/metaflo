# MetaFlo Database Architecture

This module provides a flexible database architecture for MetaFlo that allows swapping between different database implementations.

## Architecture Overview

The database layer is designed using an interface-based approach:

- `DatabaseInterface`: Defines the contract that all database implementations must follow
- `DatabaseFactory`: Creates instances of different database implementations based on configuration
- Database Providers: Concrete implementations of the `DatabaseInterface` for different database systems

## Available Database Providers

### JsonFileDatabase (Default)

The default database provider that stores data in a JSON file:

```typescript
const jsonFileDb = DatabaseFactory.createDatabase({
  type: "json-file",
  jsonFilePath: "/path/to/db.json",
});
```

### InMemoryDatabase

An in-memory database implementation, useful for testing:

```typescript
const inMemoryDb = DatabaseFactory.createDatabase({
  type: "in-memory",
});
```

### PostgresDatabase

A PostgreSQL implementation (requires additional setup):

```typescript
const postgresDb = DatabaseFactory.createDatabase({
  type: "postgres",
  postgresConnectionString:
    "postgresql://username:password@localhost:5432/metaflo",
});
```

**Note:** To use the PostgreSQL implementation, you need to install the required dependencies:

```bash
npm install pg @types/pg --save
```

## Implementing a New Database Provider

To add a new database provider, follow these steps:

1. Create a new file in the `databases` directory
2. Implement the `DatabaseInterface` with your database-specific logic
3. Update the `DatabaseType` and `DatabaseFactory` in `database.ts` to include your new provider

Example implementation structure:

```typescript
import {
  DatabaseInterface,
  WorkflowEntry,
  WorkflowRunEntry,
  TaskRunEntry,
} from "../database";
import { WorkflowRun, TaskRun } from "../../../../shared/types";

export class MyCustomDatabase implements DatabaseInterface {
  // Constructor and private fields

  async initialize(): Promise<void> {
    // Initialize database connection
  }

  // Implement all required methods from DatabaseInterface
  async createWorkflow(
    id: string,
    workflowConfig: string
  ): Promise<WorkflowEntry> {
    // Implementation
  }

  // ... other methods
}
```

Then update the factory in `database.ts`:

```typescript
export type DatabaseType =
  | "json-file"
  | "in-memory"
  | "postgres"
  | "my-custom-db";

interface DatabaseConfig {
  type: DatabaseType;
  jsonFilePath?: string;
  postgresConnectionString?: string;
  myCustomConfig?: any;
}

export class DatabaseFactory {
  static createDatabase(config: DatabaseConfig): DatabaseInterface {
    switch (config.type) {
      // ... existing cases
      case "my-custom-db":
        const { MyCustomDatabase } = require("./databases/my-custom-database");
        return new MyCustomDatabase(config.myCustomConfig);
      default:
        throw new Error(`Unknown database type: ${config.type}`);
    }
  }
}
```

## Configuration

The database type can be configured by modifying the `databaseConfig` object in `database.ts`:

```typescript
const databaseConfig: DatabaseConfig = {
  type: "json-file",
  jsonFilePath: path.join(__dirname, "./db.json"),
};

export const db = DatabaseFactory.createDatabase(databaseConfig);
```
