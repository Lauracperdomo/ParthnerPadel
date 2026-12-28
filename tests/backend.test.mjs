// node --experimental-transform-types --disable-warning=ExperimentalWarning --test tests/backend.test.mjs
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";
import { sql } from "kysely";

registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL?.endsWith(".ts") && /^\.\.?\//.test(specifier) && !extname(specifier)) {
      return next(`${specifier}.ts`, context);
    }
    return next(specifier, context);
  },
});

const origin = "http://localhost:3701";
const password = randomUUID();
const exec = promisify(execFile);

test("sesiones, ranking, privacidad y gestión de torneos", async (t) => {
  const directory = await mkdtemp(join(tmpdir(), "padel-backend-"));
  const managedTestUrl = process.env.PADEL_TEST_POSTGRES_URL;
  process.env.PGLITE_PATH = directory;
  process.env.BETTER_AUTH_URL = origin;
  delete process.env.BETTER_AUTH_SECRET;
  delete process.env.BETTER_AUTH_IP_HEADER;
  delete process.env.DATABASE_URL;
  delete process.env.DATABASE_URL_UNPOOLED;
  delete process.env.CURSOR_APP_ID;

  const auth = await import("../app/api/auth/[...all]/route.ts");
  const state = await import("../app/api/padel/state/route.ts");
  const actions = await import("../app/api/padel/[action]/route.ts");
  const { getDb, closeDb } = await import("../lib/server/db.mjs");
  t.after(async () => {
    await closeDb();
    await rm(directory, { recursive: true, force: true });
  });
  if (managedTestUrl) {
    const url = new URL(managedTestUrl);
    assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(url.hostname));
    assert.match(url.pathname, /^\/padel_backend_test_[0-9a-f-]+$/i);
    process.env.DATABASE_URL = managedTestUrl;
    process.env.BETTER_AUTH_SECRET = randomUUID() + randomUUID();
    await exec(process.execPath, ["scripts/migrate.mjs"]);
    await exec(process.execPath, ["scripts/migrate.mjs"]); // Repeat builds are no-ops.
  }

  function request(path, { user, body, requestOrigin = origin, url = origin } = {}) {
    const headers = { origin: requestOrigin };
    if (body !== undefined) headers["content-type"] = "application/json";
    if (user?.cookie) headers.cookie = user.cookie;
    return new Request(`${url}${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }
  async function signUp(name) {
    const email = `${randomUUID()}@example.test`;
    const response = await auth.POST(request("/api/auth/sign-up/email", { body: { name, email, password } }));
    assert.equal(response.status, 200, await response.clone().text());
    const cookie = response.headers.getSetCookie().map((part) => part.split(";")[0]).join("; ");
    const { user } = await response.json();
    assert.ok(cookie);
    return { ...user, cookie };
  }
  function action(name, user, body, requestOrigin) {
    return actions.POST(request(`/api/padel/${name}`, { user, body, requestOrigin }), {
      params: Promise.resolve({ action: name }),
    });
  }
  async function expectStatus(response, status) {
    const actual = await response;
    const data = await actual.json();
    assert.equal(actual.status, status, JSON.stringify(data));
    if (status >= 400) assert.equal(typeof data.error, "string");
    return data;
  }
  async function read(user) {
    return expectStatus(state.GET(request("/api/padel/state", { user })), 200);
  }

  const guest = await read();
  assert.equal(guest.viewer, null);
  assert.ok(guest.players.every((player) => player.isSample));
  assert.ok(guest.tournaments.every((tournament) => tournament.isSample));
  await expectStatus(action("profile", null, { declaredCategory: "5ta" }), 401);

  const player = await signUp("Jugadora principal");
  const firstVoter = await signUp("Primer voto");
  const secondVoter = await signUp("Segundo voto");
  const thirdVoter = await signUp("Tercer voto");
  const club = await signUp("Gestora de club");
  const rivalClub = await signUp("Otro club");

  await t.test("sesiones y origen público explícito detrás de un proxy", async () => {
    assert.equal((await read(player)).viewer.id, player.id);
    assert.equal((await read(player)).viewer.category, null);
    const signedIn = await auth.POST(request("/api/auth/sign-in/email", {
      body: { email: player.email, password },
      url: "http://internal-proxy:8080",
    }));
    assert.equal(signedIn.status, 200, await signedIn.clone().text());
    const secondSession = { cookie: signedIn.headers.getSetCookie().map((part) => part.split(";")[0]).join("; ") };
    const signedOut = await auth.POST(request("/api/auth/sign-out", { user: secondSession, body: {} }));
    assert.equal(signedOut.status, 200);
    assert.equal((await read(secondSession)).viewer, null);
    await expectStatus(action("profile", player, { declaredCategory: "5ta" }, "https://otro.example"), 403);
  });

  await t.test("categoría declarada inmutable y mediana de tres votos únicos", async () => {
    await expectStatus(action("profile", player, { declaredCategory: "3ra", role: "club" }), 200);
    await expectStatus(action("profile", player, { declaredCategory: "5ta" }), 409);
    await expectStatus(action("vote", player, { playerId: player.id, category: "5ta" }), 403);
    await expectStatus(action("vote", firstVoter, { playerId: player.id, category: "5ta" }), 409);
    await expectStatus(action("profile", firstVoter, { declaredCategory: "5ta" }), 200);
    await expectStatus(action("profile", secondVoter, { declaredCategory: "5ta" }), 200);
    await expectStatus(action("profile", thirdVoter, { declaredCategory: "6ta" }), 200);
    await expectStatus(action("vote", firstVoter, { playerId: player.id, category: "Fem C" }), 400);
    await expectStatus(action("vote", firstVoter, { playerId: "sample-solano", category: "Fem C" }), 403);
    const vote = await expectStatus(action("vote", firstVoter, { playerId: player.id, category: "7ta" }), 200);
    assert.equal(vote.votes[0].category, "7ta");
    assert.ok(vote.votes[0].updatedAt.endsWith("Z"));
    await expectStatus(action("vote", firstVoter, { playerId: player.id, category: "2da" }), 200);
    await expectStatus(action("vote", secondVoter, { playerId: player.id, category: "5ta" }), 200);
    const interim = (await read(player)).viewer;
    assert.equal(interim.category, "3ra");
    assert.equal(interim.suggestedCategory, "4ta");
    assert.equal(interim.points, 200);
    await expectStatus(action("vote", thirdVoter, { playerId: player.id, category: "6ta" }), 200);
    const ranked = (await read(player)).viewer;
    assert.equal(ranked.role, "player");
    assert.equal(ranked.category, "5ta");
    assert.equal(ranked.votesReceived, 3);
    assert.equal(ranked.points, 300);
    assert.equal(ranked.rank, 1);
    const publicState = await read();
    assert.equal(publicState.players.find((p) => p.id === player.id).rank, ranked.rank);
    assert.deepEqual(publicState.votes, []);
    assert.ok(!JSON.stringify(publicState).includes(player.email));
  });

  await t.test("cupos concurrentes, controles de club y resultados privados", async () => {
    assert.equal((await read(club)).viewer.role, "player");
    const tournamentInput = {
      name: "Abierto del Club",
      location: "Bogotá",
      startsAt: new Date(Date.now() + 3_600_000).toISOString(),
      category: "5ta",
      modality: "Mixto",
      capacity: 2,
      clubName: "Nombre no aprobado",
    };
    await expectStatus(action("tournaments", club, tournamentInput), 403);

    // Fixture approvals; the operator command is exercised separately below.
    const db = await getDb();
    await sql`INSERT INTO padel_clubs (user_id, club_name) VALUES (${club.id}, 'Club autorizado'), (${rivalClub.id}, 'Segundo club')`.execute(db);
    const published = await expectStatus(action("tournaments", club, tournamentInput), 200);
    const tournament = published.tournaments.find((item) => item.isOwned);
    assert.equal(tournament.clubName, "Club autorizado");
    const tournamentId = tournament.id;
    await expectStatus(action("tournament-status", rivalClub, { tournamentId, status: "cancelled" }), 403);
    await expectStatus(action("tournament-status", club, { tournamentId, status: "completed" }), 409);
    await expectStatus(action("tournament-status", club, { tournamentId, status: "closed" }), 200);
    await expectStatus(action("enroll", player, { tournamentId }), 409);
    await expectStatus(action("tournament-status", club, { tournamentId, status: "open" }), 200);
    await expectStatus(action("enroll", thirdVoter, { tournamentId }), 403);
    const eligible = [player, firstVoter, secondVoter];
    const enrollments = await Promise.all(eligible.map((regular) => action("enroll", regular, { tournamentId })));
    assert.deepEqual(enrollments.map((r) => r.status).sort(), [200, 200, 409]);
    const winningPlayer = eligible[enrollments.findIndex((r) => r.ok)];
    await expectStatus(action("enroll", winningPlayer, { tournamentId }), 409);
    const priv = await read(club);
    assert.equal(priv.tournaments.find((item) => item.id === tournamentId).enrolledCount, 2);
    assert.equal(priv.entries.length, 2);
    assert.equal((await read(winningPlayer)).entries.length, 1);
    assert.deepEqual((await read(rivalClub)).entries, []);
    assert.deepEqual((await read()).entries, []);

    await sql`UPDATE padel_tournaments SET starts_at = now() - interval '1 minute' WHERE id = ${tournamentId}`.execute(db);
    await expectStatus(action("enroll", winningPlayer, { tournamentId: "sample-circuito-norte" }), 403);
    await sql`UPDATE padel_tournaments SET starts_at = now() - interval '1 minute' WHERE id = 'sample-abierto-sabana'`.execute(db);
    await expectStatus(action("enroll", thirdVoter, { tournamentId: "sample-abierto-sabana" }), 409);
    await expectStatus(action("tournament-status", club, { tournamentId, status: "completed" }), 200);
    await expectStatus(action("tournament-status", club, { tournamentId, status: "open" }), 409);
    await expectStatus(action("result", rivalClub, { tournamentId, playerId: winningPlayer.id, place: 1 }), 403);
    await expectStatus(action("result", club, { tournamentId, playerId: winningPlayer.id, place: 3 }), 400);
    await expectStatus(action("result", club, { tournamentId, playerId: winningPlayer.id, place: 1 }), 200);
    assert.equal((await read(winningPlayer)).entries[0].place, 1);
    await expectStatus(action("result", club, { tournamentId, playerId: winningPlayer.id, place: null }), 200);
    assert.equal((await read(winningPlayer)).entries[0].place, null);

    const additional = await expectStatus(action("tournaments", club, { ...tournamentInput, name: "Otra fecha", capacity: 6 }), 200);
    const single = additional.tournaments.find((item) => item.name === "Otra fecha").id;
    await expectStatus(action("enroll", player, { tournamentId: single }), 200);
    await sql`UPDATE padel_tournaments SET starts_at = now() - interval '1 minute' WHERE id = ${single}`.execute(db);
    await expectStatus(action("tournament-status", club, { tournamentId: single, status: "completed" }), 200);
    await expectStatus(action("result", club, { tournamentId: single, playerId: player.id, place: 2 }), 400);
  });

  await t.test("límite de intentos en base de datos y promoción persistente por CLI", async () => {
    const limited = await Promise.all(Array.from({ length: 10 }, () => auth.POST(request("/api/auth/sign-in/email", {
      body: { email: `${randomUUID()}@example.test`, password },
    }))));
    assert.ok(limited.some((res) => res.status === 429 && res.headers.get("Retry-After")));
    const db = await getDb();
    const persisted = await sql`SELECT key FROM "rateLimit"`.execute(db);
    assert.ok(persisted.rows.length > 0);

    await closeDb();
    const promoted = await exec(process.execPath, ["scripts/club.mjs", "grant", thirdVoter.email, "Club por CLI"]);
    assert.match(promoted.stdout, /Club aprobado/);
    const reopened = await getDb();
    const roles = await sql`SELECT club_name FROM padel_clubs WHERE user_id = ${thirdVoter.id}`.execute(reopened);
    assert.equal(roles.rows[0].club_name, "Club por CLI");
    const entry = await sql`SELECT 1 FROM padel_entries LIMIT 1`.execute(reopened);
    assert.equal(entry.rows.length, 1);
  });
});
