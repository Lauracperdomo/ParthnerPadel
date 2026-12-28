import { sql } from "kysely";
import { closeDb, getDb } from "../lib/server/db.mjs";

const [action, rawEmail, rawName, ...extra] = process.argv.slice(2);
const email = rawEmail?.trim().toLowerCase();
const name = rawName?.trim();

if (action !== "grant" || !email || email.length > 254 || !name || [...name].length > 100 || extra.length) {
  console.error('Uso: npm run club -- grant correo@dominio.com "Nombre del club"');
  process.exitCode = 1;
} else {
  try {
    const db = await getDb();
    const result = await sql`
      INSERT INTO padel_clubs (user_id, club_name)
      SELECT id, ${name} FROM "user" WHERE email = ${email}
      ON CONFLICT (user_id) DO UPDATE SET club_name = excluded.club_name
      RETURNING user_id
    `.execute(db);

    if (!result.rows.length) {
      console.error("No se encontró una cuenta registrada con ese correo.");
      process.exitCode = 1;
    } else {
      console.log("Club aprobado.");
    }
  } catch (error) {
    console.error("No se pudo aprobar el club.", error.code ?? error.name);
    process.exitCode = 1;
  } finally {
    await closeDb().catch(() => undefined);
  }
}
