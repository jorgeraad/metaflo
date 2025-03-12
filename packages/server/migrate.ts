import "dotenv/config";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import path from "path";

async function runMigrations() {
  // Ensure DATABASE_URL is set
  const connectionString =
    process.env.DATABASE_URL ||
    "postgres://postgres:postgres@localhost:5432/metaflo";

  console.log("Running database migrations...");

  // Create a dedicated postgres client for migrations with a single connection
  const migrationClient = postgres(connectionString, {
    max: 1,
    ssl: process.env.NODE_ENV === "production" ? "require" : undefined,
  });

  try {
    // Initialize Drizzle ORM with the postgres client
    const db = drizzle(migrationClient);

    // Run migrations from the drizzle directory
    await migrate(db, {
      migrationsFolder: path.join(__dirname, "drizzle"),
    });

    console.log("Migrations completed successfully!");
  } catch (error) {
    console.error("Migration failed:", error);
    process.exit(1);
  } finally {
    // Always close the migration client to release connections
    await migrationClient.end();
  }
}

// Run migrations when this script is executed directly
if (require.main === module) {
  runMigrations().catch((error) => {
    console.error("Unhandled error during migration:", error);
    process.exit(1);
  });
}

// Export for programmatic usage
export { runMigrations };
