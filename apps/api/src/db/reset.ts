import { pool } from "./index.js";
import { runMigrations } from "./migrate.js";
import { runSeed } from "./seed.js";

async function reset() {
  console.log("Recreando esquema public...");
  await pool.query("drop schema public cascade");
  await pool.query("create schema public");
  await runMigrations();
  await runSeed();
  console.log("Base de datos recreada y sembrada.");
  await pool.end();
}

reset().catch(async (error) => {
  console.error("Error reiniciando la base de datos:", error);
  await pool.end();
  process.exit(1);
});
