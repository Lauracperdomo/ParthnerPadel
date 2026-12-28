import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { Kysely, PostgresDialect } from "kysely";
import pg from "pg";
import { applyMigrations } from "./migrations.mjs";
import { pgliteDialect } from "./pglite-dialect.mjs";

const localDirectory = () => resolve(/*turbopackIgnore: true*/ process.env.PGLITE_PATH?.trim() || ".pglite");
export const isPublished = () => Boolean(process.env.CURSOR_APP_ID?.trim());
export const databaseUrl = () => process.env.DATABASE_URL?.trim();
const shared = (globalThis.padelDbState ??= {});

async function open() {
  const url = databaseUrl();
  if (url) {
    const dialect = new PostgresDialect({ pool: new pg.Pool({ connectionString: url, max: 5 }) });
    return new Kysely({ dialect });
  }
  if (isPublished()) throw new Error("Falta DATABASE_URL en la aplicación publicada.");

  const directory = localDirectory();
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const client = await PGlite.create(resolve(directory, "database"));
  try {
    await applyMigrations(client);
    return new Kysely({ dialect: pgliteDialect(client) });
  } catch (error) {
    await client.close().catch(() => undefined);
    throw error;
  }
}

export function getDb() {
  shared.db ??= open().catch((error) => {
    shared.db = undefined;
    throw error;
  });
  return shared.db;
}

export async function closeDb() {
  const db = shared.db;
  shared.db = undefined;
  if (db) await (await db).destroy();
}

async function createLocalSecret() {
  const directory = localDirectory();
  const path = resolve(directory, "auth.secret");
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const secret = randomBytes(32).toString("base64url");
  try {
    await writeFile(path, secret, { flag: "wx", mode: 0o600 });
    return secret;
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    const stored = (await readFile(path, "utf8")).trim();
    if (stored.length < 32) throw new Error("El secreto local de autenticación no es válido.");
    return stored;
  }
}

export async function getAuthSecret() {
  const configured = process.env.BETTER_AUTH_SECRET?.trim();
  if (configured && configured.length >= 32) return configured;
  if (configured || isPublished() || databaseUrl()) {
    throw new Error("Configura BETTER_AUTH_SECRET con al menos 32 caracteres aleatorios.");
  }
  shared.secret ??= createLocalSecret().catch((error) => {
    shared.secret = undefined;
    throw error;
  });
  return shared.secret;
}
