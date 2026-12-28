"use client";

import Link from "next/link";
import { ArrowRight, ChartNoAxesColumnIncreasing, CircleUserRound, Medal, Search, Vote } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { CATEGORIES, type Category, type PadelState, type Player } from "@/lib/contracts";
import type { Mutate } from "@/components/dashboard";
import { ActionButton, Avatar, Badge, Empty, EventDate, Heading, loginTo, Pager, RowLink, SearchBox, Select, SideNote, usePages } from "@/components/panel-ui";

const playerHref = (id: string) => `/panel/jugadores/${encodeURIComponent(id)}`;
const clean = (value: string) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("es");
const byName = (a: Player, b: Player) => a.name.localeCompare(b.name, "es");

function PlayerName({ player }: { player: Player }) {
  return <Link className="pd-table-user" href={playerHref(player.id)}><Avatar name={player.name} /><span>{player.name}{player.isSample && <small className="pd-sample">Ejemplo</small>}</span></Link>;
}

export function Ranking({ players }: { players: Player[] }) {
  const [category, setCategory] = useState("");
  const [order, setOrder] = useState("rank");
  const examples = !players.some((player) => !player.isSample);
  const ranked = players.flatMap((player) => player.rank !== null && player.isSample === examples && (!category || category === player.category) ?
    [{ ...player, rank: player.rank }] : []);
  ranked.sort((a, b) => order === "name" ? byName(a, b) : order === "points" ? b.points - a.points || byName(a, b) : a.rank - b.rank);
  const list = usePages(ranked, 11);
  return <>
    <Heading title="Ranking general">Los jugadores se ordenan por categoría y por los puntos de los votos de la comunidad.</Heading>
    <section className="pd-panel" aria-label="Clasificación general">
      <div className="pd-filter"><h2 className="pd-filter-title">Filtrar:</h2>
        <Select label="Categoría" blank="Todas las categorías" value={category} options={CATEGORIES} onChange={(value) => { setCategory(value); list.change(1); }} />
        <Select label="Orden" value={order} options={[{ value: "rank", label: "Posición" }, { value: "name", label: "Nombre A–Z" }, { value: "points", label: "Más puntos" }]} onChange={(value) => { setOrder(value); list.change(1); }} />
      </div>
      <div className="pd-split">
        <div>
          {ranked.length ? <div className="pd-table-wrap"><table className="pd-table pd-table-rank">
            <thead><tr><th>Posición</th><th>Jugador</th><th>Categoría</th><th>Puntos</th></tr></thead>
            <tbody>{list.shown.map((player) => <tr key={player.id}>
              <td><span className="pd-rank">{player.rank === 1 ? <><Medal size={17} aria-hidden="true" /><span className="pd-sr">1</span></> : player.rank}</span></td>
              <td><PlayerName player={player} /></td>
              <td><Badge color={player.category}>{player.category}</Badge></td>
              <td><strong>{player.points}</strong></td>
            </tr>)}</tbody>
          </table></div> : <Empty title="Todavía no hay jugadores en esta categoría" icon={ChartNoAxesColumnIncreasing} />}
          <Pager {...list} />
        </div>
        <SideNote title="¿Cómo se calcula el ranking?" icon={ChartNoAxesColumnIncreasing}>
          <p>Cada jugador puede emitir un voto por persona. Cada voto recibido suma 100 puntos. Con al menos tres votos, la categoría pasa a ser la mediana de las categorías votadas.</p>
        </SideNote>
      </div>
    </section>
  </>;
}

export function PlayerSearch({ players }: { players: Player[] }) {
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const matches = players.filter((player) => clean(player.name).includes(clean(query).trim()) && (!category || player.category === category)).sort(byName);
  const list = usePages(matches, 12);
  return <>
    <Heading title="Buscar jugadores">Encuentra jugadores, conoce su perfil y vota por la categoría que crees que tienen.</Heading>
    <form className="pd-filter pd-panel" onSubmit={(event) => { event.preventDefault(); setQuery(search); list.change(1); }}>
      <h2 className="pd-filter-title">Filtrar:</h2>
      <SearchBox value={search} onChange={(value) => { setSearch(value); if (!value) { setQuery(""); list.change(1); } }} />
      <Select label="Categoría" blank="Todas las categorías" value={category} options={CATEGORIES} onChange={(value) => { setCategory(value); list.change(1); }} />
      <ActionButton>Buscar</ActionButton>
    </form>
    {matches.length ? <div className="pd-cards">{list.shown.map((player) =>
      <article className="pd-player" key={player.id}>
        <Avatar name={player.name} />
        <div className="pd-player-info"><strong>{player.name}</strong>
          <div className="pd-tags"><Badge color={player.category}>{player.category || "Sin categoría"}</Badge>{player.isSample && <small>Ejemplo</small>}</div>
          <small>{player.points} pts</small>
          <Link className="pd-link" href={playerHref(player.id)} aria-label={`Ver perfil de ${player.name}`}>Ver perfil <ArrowRight size={13} aria-hidden="true" /></Link>
        </div>
      </article>)}</div> : <div className="pd-panel"><Empty title="No se encontraron jugadores" icon={Search}>Prueba con otro nombre o cambia la categoría.</Empty></div>}
    <Pager {...list} />
  </>;
}

export function VoteHistory({ state }: { state: PadelState }) {
  const [category, setCategory] = useState("");
  const byId = new Map(state.players.map((player) => [player.id, player]));
  const records = state.votes.filter((vote) => !category || vote.category === category).flatMap((vote) => {
    const player = byId.get(vote.playerId);
    return player ? [{ vote, player }] : [];
  });
  const list = usePages(records, 11);
  return <>
    <Heading title="Mis votos">Consulta las categorías que votaste y abre el perfil de cada jugador.</Heading>
    <section className="pd-panel" aria-label="Historial de mis votos">
      <div className="pd-filter"><h2 className="pd-filter-title">Historial de mis votos</h2>
        <Select label="Categoría votada" blank="Todas las categorías" value={category} options={CATEGORIES} onChange={(value) => { setCategory(value); list.change(1); }} />
      </div>
      <div className="pd-split">
        <div>
          {records.length ? <div className="pd-table-wrap"><table className="pd-table pd-table-votes">
            <thead><tr><th>Fecha</th><th>Jugador</th><th>Tu voto</th><th>Cat. actual</th><th><span className="pd-sr">Perfil</span></th></tr></thead>
            <tbody>{list.shown.map(({ vote, player }) => <tr key={player.id}>
              <td><EventDate date={vote.updatedAt} /></td><td><PlayerName player={player} /></td><td><Badge color={vote.category}>{vote.category}</Badge></td>
              <td><Badge color={player.category}>{player.category || "—"}</Badge></td><td><RowLink href={playerHref(player.id)} label={`Abrir perfil de ${player.name}`} /></td>
            </tr>)}</tbody>
          </table></div> : <Empty title={category ? "No hay votos con ese filtro" : "Todavía no has votado"} icon={Vote}>
            <Link className="pd-link" href="/panel/jugadores">Buscar jugadores <ArrowRight size={16} /></Link>
          </Empty>}
          <Pager {...list} />
        </div>
        <SideNote title="¿Cómo funcionan los votos?" icon={Vote}>
          <p>Tu voto ayuda a ubicar a cada persona en su nivel de juego. Puedes actualizarlo cuando quieras.</p>
          <ol><li>Busca al jugador.</li><li>Elige una categoría.</li><li>Guarda tu voto.</li></ol>
        </SideNote>
      </div>
    </section>
  </>;
}

function Stat({ label, value, children }: { label: string; value: ReactNode; children?: ReactNode }) {
  return <article className="pd-stat"><span>{label}</span><strong>{value}</strong>{children}</article>;
}

export function Profile({ viewer, state, mutate }: { viewer: Player; state: PadelState; mutate: Mutate }) {
  const [category, setCategory] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!category || busy) return;
    setBusy(true);
    setError("");
    try { await mutate("profile", { declaredCategory: category }); }
    catch (problem) { setError(problem instanceof Error ? problem.message : "No se pudo guardar la categoría."); }
    finally { setBusy(false); }
  }
  const completed = state.entries.filter((entry) => entry.playerId === viewer.id &&
    state.tournaments.find((tournament) => tournament.id === entry.tournamentId)?.status === "completed").length;
  return <>
    <Heading title="Mi perfil">Consulta tu categoría, tus votos recibidos y tu avance en la comunidad.</Heading>
    <section className="pd-panel">
      <div className="pd-profile-top"><Avatar name={viewer.name} large /><div>
        <h2>Hola, {viewer.name.split(/\s/)[0]} <span aria-hidden="true">👋</span></h2>
        <p>{viewer.role === "club" ? (viewer.clubName ?? "Club de pádel") : viewer.name}</p>
        <div className="pd-tags"><Badge color="green">● Activo</Badge>
          {viewer.category && <Badge color={viewer.category}>Categoría {viewer.category}</Badge>}</div>
      </div></div>
      {viewer.role === "club" ? <div className="pd-stats"><Stat label="Torneos publicados" value={state.tournaments.filter((item) => item.isOwned).length}>
        <Link className="pd-link" href="/panel/club">Ir al panel del club <ArrowRight size={15} /></Link>
      </Stat></div> : <>
        <div className="pd-stats">
          <Stat label="Mi ranking" value={viewer.rank ? `#${viewer.rank}` : "Sin posición"}><Link className="pd-link" href="/panel/ranking">Ver ranking <ArrowRight size={15} /></Link></Stat>
          <Stat label="Votos recibidos" value={viewer.votesReceived}><p>{viewer.points} puntos en el ranking</p></Stat>
          <Stat label="Categoría sugerida" value={viewer.suggestedCategory || "Pendiente"}><p>Se hace efectiva con al menos tres votos.</p></Stat>
          <Stat label="Torneos jugados" value={completed}><Link className="pd-link" href="/panel/mis-torneos">Ver mis torneos <ArrowRight size={15} /></Link></Stat>
          <Stat label="Próximo objetivo" value={viewer.category ? "Compite en tu nivel" : "Completa tu perfil"}><Link className="pd-link" href={viewer.category ? "/panel/torneos" : "#categoria-inicial"}>{viewer.category ? "Explorar torneos" : "Elegir categoría"} <ArrowRight size={15} /></Link></Stat>
        </div>
      </>}
    </section>
    {viewer.role === "player" && !viewer.declaredCategory && <section className="pd-panel" id="categoria-inicial">
      <h2 className="pd-subheading">Elige tu categoría inicial</h2>
      <p className="pd-description">Podrás inscribirte en torneos de tu nivel. Después de guardar tu categoría inicial, solo los votos de la comunidad podrán cambiar tu categoría actual.</p>
      <form className="pd-inline" onSubmit={save}>
        <div className="pd-field"><label htmlFor="pd-initial-category">Categoría inicial</label><select id="pd-initial-category" required value={category} onChange={(event) => setCategory(event.target.value)}><option value="">Selecciona una categoría</option>{CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select></div>
        <ActionButton busy={busy} disabled={!category}>Guardar categoría</ActionButton>
      </form>
      {error && <p className="pd-feedback pd-error" role="alert">{error}</p>}
    </section>}
  </>;
}

export function PlayerDetails({ state, id, mutate }: { state: PadelState; id: string; mutate: Mutate }) {
  const player = state.players.find((item) => item.id === id);
  const previous = state.votes.find((vote) => vote.playerId === id);
  const [category, setCategory] = useState<Category | "">(previous?.category ?? "");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  if (!player) return <div className="pd-panel"><Empty title="No encontramos ese perfil" icon={CircleUserRound}><Link className="pd-link" href="/panel/jugadores">Volver a buscar jugadores</Link></Empty></div>;
  const scale = player.category?.startsWith("Fem ") ? CATEGORIES.slice(7) : CATEGORIES.slice(0, 7);
  async function vote(event: FormEvent) {
    event.preventDefault();
    if (busy || !category) return;
    setBusy(true);
    setFeedback(null);
    try {
      await mutate("vote", { playerId: id, category });
      setFeedback({ ok: true, message: "Tu voto se guardó correctamente." });
    } catch (problem) { setFeedback({ ok: false, message: problem instanceof Error ? problem.message : "No se pudo guardar el voto." }); }
    finally { setBusy(false); }
  }
  return <>
    <Heading title="Perfil de jugador">Conoce su categoría actual y cómo la comunidad valora su nivel.</Heading>
    <section className="pd-panel">
      <div className="pd-profile-top"><Avatar name={player.name} large /><div><h2>{player.name}</h2><div className="pd-tags">
        <Badge color={player.category}>{player.category ? `Categoría ${player.category}` : "Sin categoría"}</Badge>{player.isSample && <Badge>Perfil de ejemplo</Badge>}
      </div></div></div>
      <div className="pd-stats"><Stat label="Posición" value={player.rank ? `#${player.rank}` : "Sin posición"} /><Stat label="Puntos" value={player.points} /><Stat label="Votos recibidos" value={player.votesReceived} /></div>
    </section>
    {state.viewer?.id !== id && <section className="pd-panel">
      <h2 className="pd-subheading">¿En qué categoría jugaría esta persona?</h2>
      {!state.viewer ? <Link className="pd-primary" href={loginTo(playerHref(id))}>Inicia sesión para votar</Link> :
        state.viewer.role === "club" ? <p className="pd-description">Los votos los emiten las cuentas de jugadores.</p> :
        player.isSample ? <p className="pd-description">Este perfil es de ejemplo. Busca un jugador registrado para votar.</p> :
        !player.category ? <p className="pd-description">Este jugador aún no ha elegido su categoría inicial.</p> :
        !state.viewer.category ? <p className="pd-description">Antes de votar, <Link className="pd-link" href="/panel/perfil">elige tu categoría inicial</Link>.</p> :
          <form className="pd-inline" onSubmit={vote}>
            <div className="pd-field"><label htmlFor="pd-vote-category">Categoría del voto</label><select id="pd-vote-category" required value={category} onChange={(event) => setCategory(event.target.value as Category | "")}>
              <option value="">Selecciona una categoría</option>{scale.map((item) => <option key={item}>{item}</option>)}
            </select></div>
            <ActionButton busy={busy} disabled={!category}>{previous ? "Actualizar voto" : "Guardar voto"}</ActionButton>
          </form>}
      {feedback && <p className={`pd-feedback${feedback.ok ? "" : " pd-error"}`} role={feedback.ok ? "status" : "alert"}>{feedback.message}</p>}
    </section>}
  </>;
}
