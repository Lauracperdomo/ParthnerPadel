import { readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";

export async function applyMigrations(driver, onApplied = () => {}) {
  const directory = resolve("migrations");
  const files = (await readdir(directory)).filter((file) => /^\d+_.+\.sql$/.test(file)).sort();
  await driver.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now()
  )`);
  const { rows } = await driver.query("SELECT name FROM schema_migrations");
  const done = new Set(rows.map(({ name }) => name));

  for (const file of files) {
    if (done.has(file)) continue;
    const source = await readFile(resolve(directory, file), "utf8");
    await driver.transaction(async (tx) => {
      await tx.exec(source);
      await tx.query("INSERT INTO schema_migrations (name) VALUES ($1)", [file]);
    });
    onApplied(file);
  }
}
