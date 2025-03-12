import type { Config } from "drizzle-kit";
import * as dotenv from "dotenv";

// Load environment variables from .env file
dotenv.config();

// Get DATABASE_URL from environment variables or use a default
const connectionString =
  process.env.DATABASE_URL ||
  "postgres://postgres:postgres@localhost:5432/metaflo";

export default {
  schema: "./src/db/databases/postgresql_database.ts",
  out: "./drizzle",
  driver: "pg",
  dbCredentials: {
    connectionString,
    ssl: true,
  },
  // Customize table names to match your naming conventions
  // In this case, we're using snake_case
  tablesFilter: ["workflows", "workflow_runs", "task_runs"],
  // Enable verbose mode for more detailed output during migrations
  verbose: true,
  // Enable "strict" mode which requires explicit migrations
  strict: true,
} satisfies Config;
