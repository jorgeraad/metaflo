import { defineConfig } from "drizzle-kit";
import * as dotenv from "dotenv";

// Load environment variables from .env file
dotenv.config();

// Get DATABASE_URL from environment variables or use a default
const connectionString =
  process.env.DATABASE_URL ||
  "postgres://postgres:postgres@localhost:5432/metaflo";

// Extract connection details from the connection string
// Format: postgres://username:password@host:port/database
const url = new URL(connectionString);
const host = url.hostname;
const port = parseInt(url.port || "5432");
const user = url.username;
const password = url.password;
const database = url.pathname.substring(1); // Remove leading '/'

// Check if we're in development environment
const isDevelopment = process.env.NODE_ENV === "development";

export default defineConfig({
  schema: "./src/db/databases/postgresql_database.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    host,
    port,
    user,
    password,
    database,
    ssl: false, // Disable SSL for all environments temporarily
  },
  // Customize table names to match your naming conventions
  // In this case, we're using snake_case
  tablesFilter: ["workflows", "workflow_runs", "task_runs"],
  // Enable verbose mode for more detailed output during migrations
  verbose: true,
  // Enable "strict" mode which requires explicit migrations
  strict: true,
});
