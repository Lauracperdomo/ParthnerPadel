import pg from "pg";
import { applyMigrations } from "../lib/server/migrations.mjs";

const url = process.env.DATABASE_URL?.trim();
if (!url) {
  console.log("migrate: DATABASE_URL no configurada; PGlite migrará al iniciar.");
} else {
  const client = new pg.Client({
    connectionString: process.env.DATABASE_URL_UNPOOLED?.trim() || url,
  });
  try {
    await client.connect();
    await client.query("SET lock_timeout = '60s'");
    await client.query("SELECT pg_advisory_lock(7272741)");
    await applyMigrations(
      {
        query: (text) => client.query(text),
        async transaction(run) {
          await client.query("BEGIN");
          try {
            await run({
              exec: (text) => client.query(text),
              query: (text, params) => client.query(text, params),
            });
            await client.query("COMMIT");
          } catch (error) {
            await client.query("ROLLBACK").catch(() => undefined);
            throw error;
          }
        },
      },
      (file) => console.log(`migrate: aplicada ${file}`),
    );
  } catch (error) {
    console.error("migrate: no se pudo actualizar la base de datos.", error.code ?? error.name);
    process.exitCode = 1;
  } finally {
    await client.end().catch(() => undefined);
  }
}
