import { hashPassword } from "better-auth/crypto";
import { sql } from "kysely";
import { closeDb, getDb } from "../lib/server/db.mjs";

const password = process.env.PADEL_E2E_PASSWORD;
if (!password || process.env.DATABASE_URL || !/^\.pglite-e2e-\d+$/.test(process.env.PGLITE_PATH ?? "")) {
  throw new Error("Las pruebas de navegador requieren una base local aislada.");
}

for (const fixture of [
  { id: "browser-club", name: "Diana Serrano", email: "club@example.test", club: "Padel Horizonte" },
  { id: "browser-player", name: "Nicolás Rojas", email: "jugador@example.test" },
]) {
  const db = await getDb();
  await sql`INSERT INTO "user" (id, name, email) VALUES (${fixture.id}, ${fixture.name}, ${fixture.email})`.execute(db);
  await sql`INSERT INTO account (id, "accountId", "providerId", "userId", password)
    VALUES (${fixture.id}, ${fixture.id}, 'credential', ${fixture.id}, ${await hashPassword(password)})`.execute(db);
  if (fixture.club) {
    await sql`INSERT INTO padel_clubs (user_id, club_name) VALUES (${fixture.id},${fixture.club})`.execute(db);
  } else {
    await sql`INSERT INTO padel_profiles (id, user_id, public_name, declared_category)
      VALUES (${fixture.id}, ${fixture.id}, ${fixture.name}, 6)`.execute(db);
  }
}
await closeDb();
