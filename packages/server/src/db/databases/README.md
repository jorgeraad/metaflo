# Database Providers

This directory contains various database implementations for MetaFlo.

## Available Providers

- **json_file_database.ts** - A simple JSON file-based database for development and testing
- **in_memory_database.ts** - An in-memory database implementation for testing
- **postgresql_database.ts** - A PostgreSQL database implementation using Drizzle ORM (recommended for production)

## Using PostgreSQL with Drizzle ORM in Production

The PostgreSQL implementation uses Drizzle ORM, which is recommended for production environments. It offers:

- Type safety
- SQL-like query API
- Modern migrations
- Better performance
- Developer-friendly tooling

### Configuration

To use PostgreSQL with Drizzle in production:

1. Set environment variables:

```
DATABASE_TYPE=postgres
DATABASE_URL=postgres://username:password@hostname:5432/database
```

2. Run migrations before starting the server:

```bash
npm run db:generate  # Generate migration files
npm run db:push      # Apply schema changes directly to the database
# or
npm run db:migrate   # Apply SQL migrations from files
```

3. Use Drizzle Studio to inspect and modify data:

```bash
npm run db:studio
```

### Schema Structure

The PostgreSQL implementation defines the following tables:

- **workflows** - Stores workflow configurations
- **workflow_runs** - Stores workflow execution runs
- **task_runs** - Stores individual task execution runs

### Migrations

Drizzle uses a file-based migration system. Migration files are stored in the `drizzle` directory at the root of the server package.

To manage migrations in a team environment:

1. Generate migrations:

   ```bash
   npm run db:generate
   ```

2. Commit migration files to source control

3. Apply migrations on deployment:
   ```bash
   npm run db:migrate
   ```

### Database Administration

For production deployments, it's recommended to:

1. Set up database backups
2. Configure proper access controls
3. Monitor database performance
4. Use environment variables for connection configuration
