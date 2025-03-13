# MetaFlo Database Architecture

This module provides a flexible database architecture for MetaFlo that allows swapping between different database implementations.

## Architecture Overview

The database layer is designed using an interface-based approach:

- `DatabaseInterface`: Defines the contract that all database implementations must follow
- `DatabaseFactory`: Creates instances of different database implementations based on configuration
- Database Providers: Concrete implementations of the `DatabaseInterface` for different database systems

## Available Database Providers

### JsonFileDatabase

A lightweight database provider that stores data in a JSON file, useful for development and small deployments:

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

### PostgresDatabase (Recommended for Production)

The recommended database implementation for production environments, utilizing PostgreSQL with Drizzle ORM:

```typescript
const postgresDb = DatabaseFactory.createDatabase({
  type: "postgres",
  connectionString: "postgresql://username:password@localhost:5432/metaflo",
});
```

**Requirements:**

- PostgreSQL 14+
- Database connection URL

## Database Migration and Schema Management

For PostgreSQL, we use Drizzle ORM for schema definition and migrations. Drizzle provides:

- Type-safe database operations
- Automatic schema validation
- Migration tools
- Database schema visualization with Drizzle Studio

### Working with Migrations

```bash
# Generate migration files based on schema changes
npm run db:generate

# Apply migrations to the database
npm run db:push

# View and manage your database with Drizzle Studio
npm run db:studio
```

## Configuration

The database type can be configured by modifying the `databaseConfig` object or through environment variables:

```typescript
// Database configuration from code
const databaseConfig: DatabaseConfig = {
  type: (process.env.DATABASE_TYPE as DatabaseType) || "json-file",
  jsonFilePath: process.env.JSON_DB_PATH || path.join(__dirname, "./db.json"),
  connectionString: process.env.DATABASE_URL,
};

export const db = DatabaseFactory.createDatabase(databaseConfig);
```

Or via environment variables:

```env
DATABASE_TYPE=postgres
DATABASE_URL=postgresql://username:password@localhost:5432/metaflo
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
  connectionString?: string;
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

## Performance Considerations

- **JsonFileDatabase**: Simple but not suitable for high concurrency; use for development
- **InMemoryDatabase**: Fast but volatile; primarily for testing
- **PostgresDatabase**: Best for production use cases with proper connection pooling
