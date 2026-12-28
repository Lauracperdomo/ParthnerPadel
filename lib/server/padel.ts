import { randomUUID } from "node:crypto";
import { sql } from "kysely";
import {
  CATEGORIES, MODALITIES, TOURNAMENT_STATUSES,
  type Entry, type PadelState, type Player, type Tournament, type TournamentStatus, type Vote,
} from "../contracts";
import { getDb } from "./db.mjs";
import { RequestError } from "./http";

type Db = Awaited<ReturnType<typeof getDb>>;
type Input = Record<string, unknown>;
type AuthUser = { id: string; name: string };
type Action = "profile" | "vote" | "tournaments" | "enroll" | "tournament-status" | "result";

type StoredPlayer = Omit<Player, "category" | "declaredCategory" | "suggestedCategory"> & {
  category: number | null;
  declaredCategory: number | null;
  suggestedCategory: number | null;
};
type StoredTournament = Omit<Tournament, "category"> & { category: number };
type StoredVote = Omit<Vote, "category"> & { category: number };
type StoredState = {
  viewer: StoredPlayer | null;
  players: StoredPlayer[];
  tournaments: StoredTournament[];
  votes: StoredVote[];
  entries: Entry[];
};

function playerDto(player: StoredPlayer): Player {
  return {
    ...player,
    category: player.category === null ? null : CATEGORIES[player.category - 1],
    declaredCategory: player.declaredCategory === null ? null : CATEGORIES[player.declaredCategory - 1],
    suggestedCategory: player.suggestedCategory === null ? null : CATEGORIES[player.suggestedCategory - 1],
  };
}

export async function readState(user: AuthUser | null): Promise<PadelState> {
  const db = await getDb();
  const viewerId = user?.id ?? null;
  const result = await sql<StoredState>`
    WITH scored AS (
      SELECT p.id, p.public_name AS name, 'player'::text AS role, NULL::text AS "clubName",
        CASE WHEN s.votes_received >= 3 THEN s.suggested_category ELSE p.declared_category END AS category,
        p.declared_category AS "declaredCategory", s.suggested_category AS "suggestedCategory",
        100 * s.votes_received AS points, s.votes_received AS "votesReceived", p.is_sample AS "isSample"
      FROM padel_profiles p
      JOIN padel_category_stats s USING (id)
      WHERE NOT EXISTS (SELECT 1 FROM padel_clubs c WHERE c.user_id = p.user_id)
    ), ranking AS (
      SELECT *, row_number() OVER (PARTITION BY "isSample" ORDER BY category, points DESC, id COLLATE "C")::integer AS rank
      FROM scored
    ), viewer AS (
      SELECT u.id, COALESCE(r.name, u.name) AS name,
        CASE WHEN c.user_id IS NULL THEN 'player' ELSE 'club' END AS role,
        c.club_name AS "clubName", r.category, r."declaredCategory", r."suggestedCategory",
        COALESCE(r.points, 0) AS points, COALESCE(r."votesReceived", 0) AS "votesReceived",
        r.rank, false AS "isSample"
      FROM "user" u LEFT JOIN ranking r USING (id)
      LEFT JOIN padel_clubs c ON c.user_id = u.id
      WHERE u.id = ${viewerId}
    ), catalog AS (
      SELECT t.id, t.name, COALESCE(c.club_name, t.sample_club_name) AS "clubName",
        t.location, t.description, t.starts_at AS "startsAt", t.category, t.modality, t.capacity,
        (SELECT count(*)::integer FROM padel_entries e WHERE e.tournament_id = t.id) AS "enrolledCount",
        t.status, t.is_sample AS "isSample", COALESCE(t.owner_id = ${viewerId}, false) AS "isOwned"
      FROM padel_tournaments t LEFT JOIN padel_clubs c ON c.user_id = t.owner_id
    )
    SELECT
      (SELECT to_jsonb(v) FROM viewer v) AS viewer,
      COALESCE((SELECT jsonb_agg(r ORDER BY r."isSample", r.rank) FROM ranking r), '[]'::jsonb) AS players,
      COALESCE((SELECT jsonb_agg(t ORDER BY t."startsAt", t.id) FROM catalog t), '[]'::jsonb) AS tournaments,
      COALESCE((SELECT jsonb_agg(jsonb_build_object('playerId', v.player_id, 'category', v.category,
        'updatedAt', v.updated_at) ORDER BY v.updated_at DESC, v.player_id)
        FROM padel_votes v WHERE v.voter_id = ${viewerId}), '[]'::jsonb) AS votes,
      COALESCE((SELECT jsonb_agg(jsonb_build_object('tournamentId', e.tournament_id,
        'playerId', e.player_id, 'playerName', p.public_name, 'place', e.place)
        ORDER BY e.tournament_id, p.public_name, e.player_id)
        FROM padel_entries e JOIN padel_tournaments t ON t.id = e.tournament_id
        JOIN padel_profiles p ON p.id = e.player_id
        WHERE e.player_id = ${viewerId} OR t.owner_id = ${viewerId}), '[]'::jsonb) AS entries
  `.execute(db);

  const { viewer, players, tournaments, votes, entries } = result.rows[0];
  return {
    viewer: viewer ? playerDto(viewer) : null,
    players: players.map(playerDto),
    tournaments: tournaments.map((t) => ({ ...t, category: CATEGORIES[t.category - 1], startsAt: new Date(t.startsAt).toISOString() })),
    votes: votes.map((v) => ({ ...v, category: CATEGORIES[v.category - 1], updatedAt: new Date(v.updatedAt).toISOString() })),
    entries,
  };
}

function bad(message: string): never {
  throw new RequestError(400, message);
}

function conflict(message: string): never {
  throw new RequestError(409, message);
}

function forbidden(message: string): never {
  throw new RequestError(403, message);
}

function missing(message: string): never {
  throw new RequestError(404, message);
}

function text(value: unknown, label: string, maximum: number, optional = false) {
  if (value === undefined && optional) return "";
  if (typeof value !== "string") return bad(`${label} no es válido.`);
  const trimmed = value.trim();
  if ((!trimmed && !optional) || [...trimmed].length > maximum || trimmed.includes("\0")) {
    return bad(`${label} debe tener ${optional ? "como máximo" : "entre 1 y"} ${maximum} caracteres.`);
  }
  return trimmed;
}

function identifier(value: unknown, label: string) {
  if (typeof value !== "string" || !/^[a-zA-Z0-9_-]{1,80}$/.test(value)) bad(`${label} no es válido.`);
  return value;
}

function choice<const T extends readonly string[]>(value: unknown, choices: T, label: string): T[number] {
  if (typeof value !== "string" || !choices.includes(value)) bad(`${label} no es válida.`);
  return value;
}

function ordinal(value: unknown) {
  return CATEGORIES.indexOf(choice(value, CATEGORIES, "La categoría")) + 1;
}

function integer(value: unknown, min: number, max: number, label: string) {
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
    bad(`${label} debe ser un número entero entre ${min} y ${max}.`);
  }
  return value;
}

function startTime(value: unknown) {
  if (typeof value !== "string" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d{1,3})?)?(?:Z|[+-]\d\d:\d\d)$/.test(value)) {
    return bad("Indica una fecha y hora con zona horaria.");
  }
  const parsed = new Date(value);
  const calendar = new Date(`${value.slice(0, 10)}T00:00:00Z`);
  if (!Number.isFinite(parsed.getTime()) || !Number.isFinite(calendar.getTime()) ||
    calendar.toISOString().slice(0, 10) !== value.slice(0, 10) || value.slice(11, 13) === "24") {
    return bad("La fecha y hora no son válidas.");
  }
  return parsed;
}

async function setProfile(db: Db, user: AuthUser, body: Input) {
  const category = ordinal(body.declaredCategory);
  const name = text(user.name, "El nombre", 70);
  await sql`
    INSERT INTO padel_profiles (id, user_id, public_name, declared_category)
    VALUES (${user.id}, ${user.id}, ${name}, ${category}) ON CONFLICT (id) DO NOTHING
  `.execute(db);
  const { rows } = await sql<{ declared_category: number }>`
    SELECT declared_category FROM padel_profiles WHERE id = ${user.id}
  `.execute(db);
  if (rows[0].declared_category !== category) conflict("La categoría declarada no se puede cambiar.");
}

async function recordVote(db: Db, user: AuthUser, body: Input) {
  const playerId = identifier(body.playerId, "El identificador del jugador");
  const category = ordinal(body.category);
  if (playerId === user.id) forbidden("No puedes votar por tu propio perfil.");
  const voter = await sql`SELECT id FROM padel_profiles WHERE user_id = ${user.id}`.execute(db);
  if (!voter.rows.length) conflict("Completa tu perfil antes de votar.");
  const { rows } = await sql<{ declared_category: number; is_sample: boolean }>`
    SELECT p.declared_category, p.is_sample FROM padel_profiles p
    WHERE p.id = ${playerId} AND NOT EXISTS (SELECT 1 FROM padel_clubs c WHERE c.user_id = p.user_id)
    FOR UPDATE
  `.execute(db);
  if (!rows[0]) missing("No encontramos ese perfil.");
  if (rows[0].is_sample) forbidden("No se puede votar por perfiles de ejemplo.");
  if ((rows[0].declared_category >= 8) !== (category >= 8)) {
    bad("El voto debe usar la misma escala de categorías que el perfil.");
  }
  await sql`
    INSERT INTO padel_votes (voter_id, player_id, category) VALUES (${user.id}, ${playerId}, ${category})
    ON CONFLICT (voter_id, player_id) DO UPDATE SET category = excluded.category, updated_at = clock_timestamp()
  `.execute(db);
}

async function publishTournament(db: Db, user: AuthUser, body: Input) {
  const name = text(body.name, "El nombre", 100);
  const location = text(body.location, "La ubicación", 140);
  const description = text(body.description, "La descripción", 1200, true);
  const category = ordinal(body.category);
  const modality = choice(body.modality, MODALITIES, "La modalidad");
  const capacity = integer(body.capacity, 2, 256, "El cupo");
  const startsAt = startTime(body.startsAt);
  const result = await sql`
    INSERT INTO padel_tournaments (id, owner_id, name, location, description, starts_at, category, modality, capacity)
    SELECT ${randomUUID()}, ${user.id}, ${name}, ${location}, ${description}, ${startsAt.toISOString()}::timestamptz,
      ${category}, ${modality}, ${capacity}
    WHERE ${startsAt.toISOString()}::timestamptz > clock_timestamp()
    RETURNING id
  `.execute(db);
  if (!result.rows.length) bad("El torneo debe comenzar en el futuro.");
}

type LockedTournament = { owner_id: string | null; status: TournamentStatus; category: number; capacity: number };

async function lockTournament(db: Db, tournamentId: string): Promise<LockedTournament> {
  const { rows } = await sql<LockedTournament>`
    SELECT owner_id, status, category, capacity FROM padel_tournaments WHERE id = ${tournamentId} FOR UPDATE
  `.execute(db);
  return rows[0] ?? missing("No encontramos ese torneo.");
}

async function hasStarted(db: Db, tournamentId: string) {
  const { rows } = await sql<{ started: boolean }>`
    SELECT starts_at <= clock_timestamp() AS started FROM padel_tournaments WHERE id = ${tournamentId}
  `.execute(db);
  return rows[0].started;
}

async function enroll(db: Db, user: AuthUser, body: Input) {
  const tournamentId = identifier(body.tournamentId, "El identificador del torneo");
  // Votes take this same profile lock. The enrollment uses a category calculated
  // after acquiring it, so it cannot miss a vote already committed.
  const profile = await sql<{ declared_category: number }>`
    SELECT declared_category FROM padel_profiles WHERE id = ${user.id} FOR UPDATE
  `.execute(db);
  if (!profile.rows.length) conflict("Completa tu perfil antes de inscribirte.");
  const tournament = await lockTournament(db, tournamentId);
  const checks = await sql<{ category: number; enrolled: number; already: boolean }>`
    SELECT CASE WHEN s.votes_received >= 3 THEN s.suggested_category ELSE ${profile.rows[0].declared_category} END AS category,
      (SELECT count(*)::integer FROM padel_entries WHERE tournament_id = ${tournamentId}) AS enrolled,
      EXISTS (SELECT 1 FROM padel_entries WHERE tournament_id = ${tournamentId} AND player_id = ${user.id}) AS already
    FROM padel_category_stats s WHERE id = ${user.id}
  `.execute(db);
  const { category, enrolled, already } = checks.rows[0];
  if (already) conflict("Ya estás inscrito en este torneo.");
  if (tournament.status !== "open") conflict("Las inscripciones ya están cerradas.");
  if (category !== tournament.category) forbidden("Tu categoría actual no coincide con la del torneo.");
  if (enrolled >= tournament.capacity) conflict("No quedan cupos en este torneo.");

  const inserted = await sql`
    INSERT INTO padel_entries (tournament_id, player_id)
    SELECT id, ${user.id} FROM padel_tournaments WHERE id = ${tournamentId} AND starts_at > clock_timestamp()
    RETURNING tournament_id
  `.execute(db);
  if (!inserted.rows.length) conflict("Las inscripciones ya están cerradas.");
}

async function setTournamentStatus(db: Db, user: AuthUser, body: Input) {
  const tournamentId = identifier(body.tournamentId, "El identificador del torneo");
  const status = choice(body.status, TOURNAMENT_STATUSES, "El estado");
  const current = await lockTournament(db, tournamentId);
  if (current.owner_id !== user.id) forbidden("Solo el club organizador puede actualizar este torneo.");
  if (current.status === status) return;
  if (current.status === "cancelled" || current.status === "completed") {
    conflict("El estado de un torneo finalizado o cancelado no se puede cambiar.");
  }
  const started = await hasStarted(db, tournamentId);
  if (status === "open" && started) conflict("El torneo ya comenzó y no se puede reabrir.");
  if (status === "completed" && !started) conflict("El torneo aún no ha comenzado.");
  await sql`UPDATE padel_tournaments SET status = ${status} WHERE id = ${tournamentId}`.execute(db);
}

async function recordResult(db: Db, user: AuthUser, body: Input) {
  const tournamentId = identifier(body.tournamentId, "El identificador del torneo");
  const playerId = identifier(body.playerId, "El identificador del jugador");
  const tournament = await lockTournament(db, tournamentId);
  if (tournament.owner_id !== user.id) forbidden("Solo el club organizador puede registrar resultados.");
  if (tournament.status !== "completed") conflict("Primero marca el torneo como finalizado.");
  const entries = await sql<{ total: number; entered: boolean }>`
    SELECT count(*)::integer AS total, COALESCE(bool_or(player_id = ${playerId}), false) AS entered
    FROM padel_entries WHERE tournament_id = ${tournamentId}
  `.execute(db);
  if (!entries.rows[0].entered) missing("El jugador no está inscrito en este torneo.");
  const place = body.place === null ? null : integer(body.place, 1, entries.rows[0].total, "La posición");
  const result = await sql`
    UPDATE padel_entries SET place = ${place} WHERE tournament_id = ${tournamentId} AND player_id = ${playerId}
    RETURNING player_id
  `.execute(db);
  if (!result.rows.length) missing("El jugador no está inscrito en este torneo.");
}

const operations = {
  profile: setProfile,
  vote: recordVote,
  tournaments: publishTournament,
  enroll,
  "tournament-status": setTournamentStatus,
  result: recordResult,
} satisfies Record<Action, (db: Db, user: AuthUser, body: Input) => Promise<void>>;

export async function performAction(action: Action, user: AuthUser, body: Input) {
  const db = await getDb();
  await db.transaction().execute(async (tx) => {
    const { rows } = await sql`SELECT user_id FROM padel_clubs WHERE user_id = ${user.id}`.execute(tx);
    const club = rows.length > 0;
    const clubOnly = action === "tournaments" || action === "tournament-status" || action === "result";
    if (clubOnly && !club) forbidden("Esta acción está reservada a clubes aprobados.");
    if (!clubOnly && club) forbidden("Esta acción está reservada a perfiles de jugadores.");
    await operations[action](tx, user, body);
  });
  return readState(user);
}

export type { Action };
