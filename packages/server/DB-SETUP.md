# PostgreSQL Database with Drizzle ORM

This document describes the PostgreSQL implementation using the Drizzle ORM in the MetaFlo server.

## Overview

The PostgreSQL implementation provides a production-ready database solution using Drizzle ORM. Drizzle is a TypeScript-focused ORM that offers type safety, better performance, and a SQL-like query API.

## Features

- **Type Safety**: Leverages TypeScript for type-safe database operations
- **Connection Pooling**: Properly manages database connections with pool limits
- **SSL Support**: Automatic SSL configuration for production environments
- **Robust Error Handling**: Comprehensive error catching and reporting
- **Transaction Support**: Uses transactions for complex operations
- **Modern Migrations**: File-based migration system with CLI tools
- **Shared Types**: Uses shared type definitions across the application

## Setting Up PostgreSQL for Development Using Docker

Docker provides an easy way to run PostgreSQL without installing it directly on your machine:

1. **Prerequisites**:

   - Install [Docker Desktop](https://www.docker.com/products/docker-desktop/) for Mac

2. **Create a PostgreSQL container with persistent storage**:

   ```bash
   docker run --name metaflo-postgres \
     -e POSTGRES_PASSWORD=password \
     -e POSTGRES_DB=metaflo \
     -v metaflo-pgdata:/var/lib/postgresql/data \
     -p 5432:5432 \
     -d postgres:15
   ```

3. **Stop the container when not in use**:

   ```bash
   docker stop metaflo-postgres
   ```

4. **Start the container again when needed**:

   ```bash
   docker start metaflo-postgres
   ```

5. **Check container status**:

   ```bash
   docker ps  # Shows running containers
   docker ps -a  # Shows all containers, including stopped ones
   ```

6. **View logs if needed**:

   ```bash
   docker logs metaflo-postgres
   ```

7. **Reset data** (if you need to start fresh):
   ```bash
   docker rm -f metaflo-postgres  # Remove the container
   docker volume rm metaflo-pgdata  # Remove the data volume
   # Then re-run the container creation command
   ```

## Configuration

The database can be configured using environment variables:

```
# Set database type to PostgreSQL
DATABASE_TYPE=postgres

# Database connection string for Docker setup
DATABASE_URL=postgres://postgres:password@localhost:5432/metaflo
```

## Initial Setup and Migrations

After configuring your database environment:

1. **Generate migrations** (if not already created):

   ```bash
   npm run db:generate
   ```

2. **Run migrations**:

   ```bash
   npm run db:run-migrations
   ```

3. **Start the server**:
   ```bash
   npm run dev
   ```

## Schema

The database schema is defined in `src/db/databases/postgresql_database.ts` and includes:

- **workflows**: Stores workflow configurations
- **workflow_runs**: Stores workflow execution runs
- **task_runs**: Stores individual task execution runs

## Type System

The PostgreSQL implementation uses shared type definitions from the `shared/types.ts` file, which are imported using the TypeScript path alias configured in `tsconfig.json`. This ensures type consistency across the client and server applications.

Key shared types include:

- `WorkflowRun`: Defines the structure of workflow execution runs
- `TaskRun`: Defines the structure of individual task runs
- `RunStatus`: Defines the possible states of a workflow run (RUNNING, COMPLETED, FAILED)
- `TaskStatus`: Defines the possible states of a task run (PENDING, RUNNING, COMPLETED, FAILED)

## Migration Management

Migrations are managed using Drizzle Kit. The following scripts are available:

- `npm run db:generate`: Generate migration files based on schema changes
- `npm run db:migrate`: Apply migrations from the migration files
- `npm run db:push`: Push schema changes directly to the database (faster for development)
- `npm run db:studio`: Launch Drizzle Studio to visualize and modify data
- `npm run db:run-migrations`: Run migrations using a dedicated script (safer for production)
- `npm run start:with-migrations`: Start the server after running migrations

### Production Migration Workflow

For production environments, we recommend using the dedicated migration script:

1. Run `npm run db:generate` in development to create migration files
2. Commit migration files to source control
3. In production, use `npm run db:run-migrations` or `npm run start:with-migrations`

The migration script (`migrate.ts`) includes:

- Proper connection handling (including SSL)
- Error management
- Connection cleanup

## Best Practices

- **Connection Limits**: Both the main database client and migration client have connection limits
- **JSON Storage**: JSON data is stored in native PostgreSQL JSON columns for better performance
- **Error Handling**: Comprehensive error handling is implemented in all database operations
- **Type Safety**: Custom types are defined for database entities to ensure type safety
- **Transactions**: Complex operations use transactions to ensure data integrity
- **Shared Types**: Uses shared types between client and server to ensure consistent data structure

## Implementation Details

The PostgreSQL implementation:

1. Uses a connection pool with a limit of 20 connections for regular operations
2. Uses a separate client with a single connection for migrations
3. Provides proper error handling and resource cleanup
4. Returns actual database values from operations using `.returning()`
5. Uses native JSON types for better performance
6. Implements transactions for complex operations (like cascading deletes)

## Data Storage in Docker

When using Docker, PostgreSQL data is stored in a Docker volume named `metaflo-pgdata`. This ensures your data persists even if you remove the container. You can:

- View volume information: `docker volume inspect metaflo-pgdata`
- Explore data inside the container: `docker exec -it metaflo-postgres ls -la /var/lib/postgresql/data`
- Create backups if needed: `docker exec -i metaflo-postgres pg_dump -U postgres metaflo > backup.sql`
- Restore from backup: `docker exec -i metaflo-postgres psql -U postgres metaflo < backup.sql`

## Troubleshooting

If you encounter issues with the database connection:

1. Check that PostgreSQL is running and accessible

   - For Docker: `docker ps` to verify the container is running
   - For native install: `pg_isready` to check connection

2. Verify the DATABASE_URL environment variable is correct

3. Check for port conflicts: If port 5432 is already in use, use a different port in the Docker command or stop the existing PostgreSQL service

4. For SSL connection issues in production, ensure your PostgreSQL server supports SSL

5. Check the server logs for detailed error messages
