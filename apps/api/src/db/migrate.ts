import path from "node:path";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { db, pool } from "./index.js";

export async function runMigrations() {
  const migrationsFolder = path.resolve(process.cwd(), "drizzle");
  await migrate(db, { migrationsFolder });
}

const isDirectRun = process.argv[1]?.replace(/\\/g, "/").endsWith("src/db/migrate.ts");

if (isDirectRun) {
  runMigrations()
    .then(async () => {
      console.log("Migraciones aplicadas.");
      await pool.end();
    })
    .catch(async (error) => {
      console.error("Error aplicando migraciones:", error);
      await pool.end();
      process.exit(1);
    });
}
