"use client";

import Link from "next/link";
import { ArrowRight, CalendarDays, Club, MapPin, Medal, Trophy, Users } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { CATEGORIES, MODALITIES, type Entry, type PadelState, type Tournament, type TournamentStatus } from "@/lib/contracts";
import type { Mutate } from "@/components/dashboard";
import { ActionButton, Badge, Empty, EventDate, Heading, loginTo, Pager, RowLink, Select, usePages } from "@/components/panel-ui";

const tournamentHref = (id: string) => `/panel/torneos/${encodeURIComponent(id)}`;
const hasStarted = (item: Tournament) => Date.parse(item.startsAt) <= Date.now();
const eventState = (item: Tournament, personal = false) => {
  if (item.status === "cancelled") return { label: "Cancelado", color: "" };
  if (item.status === "completed") return { label: "Finalizado", color: "purple" };
  if (hasStarted(item)) return { label: "En curso", color: "green" };
  if (personal) return { label: "Inscrito", color: "gold" };
  if (item.status === "closed") return { label: "Inscripciones cerradas", color: "" };
  if (item.enrolledCount >= item.capacity) return { label: "Cupos llenos", color: "gold" };
  return { label: "Inscripciones abiertas", color: "green" };
};
const stamp = (item: Tournament) => Date.parse(item.startsAt);
const placeLabel = (place: number | null) => place === 1 ? "Campeón/a" : place === 2 ? "Subcampeón/a" : place ? `Puesto ${place}` : "—";

function StatusBadge({ item, personal }: { item: Tournament; personal?: boolean }) {
  const { label, color } = eventState(item, personal);
  return <Badge color={color}>{label}</Badge>;
}

function TournamentCard({ item }: { item: Tournament }) {
  return <article className="pd-event-card">
    <div className="pd-tags"><Badge color={item.category}>{item.category}</Badge><Badge>{item.modality}</Badge>{item.isSample && <Badge>Ejemplo</Badge>}</div>
    <h2>{item.name}</h2><p>{item.clubName}</p>
    <p className="pd-event-meta"><CalendarDays size={15} aria-hidden="true" /><EventDate date={item.startsAt} /></p>
    <p className="pd-event-meta"><MapPin size={15} aria-hidden="true" />{item.location}</p>
    <StatusBadge item={item} />
    <Link className="pd-link" href={tournamentHref(item.id)} aria-label={`Ver torneo ${item.name}`}>Ver torneo <ArrowRight size={15} aria-hidden="true" /></Link>
  </article>;
}

export function TournamentCatalog({ tournaments }: { tournaments: Tournament[] }) {
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const items = tournaments.filter((item) => (!category || category === item.category) && (!status || eventState(item).label === status));
  items.sort((a, b) => Number(hasStarted(a)) - Number(hasStarted(b)) || stamp(a) - stamp(b));
  const list = usePages(items, 9);
  return <>
    <Heading title="Torneos">Encuentra el próximo reto. Consulta la categoría, el club y los cupos antes de inscribirte.</Heading>
    <div className="pd-filter pd-panel"><h2 className="pd-filter-title">Filtros:</h2>
      <Select label="Categoría" blank="Todas las categorías" value={category} options={CATEGORIES} onChange={(value) => { setCategory(value); list.change(1); }} />
      <Select label="Estado" blank="Todos los estados" value={status} options={["Inscripciones abiertas", "En curso", "Finalizado", "Cupos llenos", "Inscripciones cerradas", "Cancelado"]} onChange={(value) => { setStatus(value); list.change(1); }} />
    </div>
    {items.length ? <div className="pd-cards">{list.shown.map((item) => <TournamentCard item={item} key={item.id} />)}</div> :
      <div className="pd-panel"><Empty title="No hay torneos con esos filtros" icon={CalendarDays}>Cambia los filtros para ver otras opciones.</Empty></div>}
    <Pager {...list} />
  </>;
}

export function MyTournaments({ state }: { state: PadelState }) {
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [year, setYear] = useState("");
  const lookup = new Map(state.tournaments.map((item) => [item.id, item]));
  const records = state.entries.filter((entry) => entry.playerId === state.viewer?.id).flatMap((entry) => {
    const item = lookup.get(entry.tournamentId);
    return item ? [{ ...entry, item }] : [];
  }).sort((a, b) => stamp(b.item) - stamp(a.item));
  const eventYear = (item: Tournament) => new Intl.DateTimeFormat("es-CO", { year: "numeric", timeZone: "America/Bogota" }).format(new Date(item.startsAt));
  const years = [...new Set(records.map(({ item }) => eventYear(item)))].sort().reverse();
  const selected = records.filter(({ item }) => (!category || item.category === category) && (!year || eventYear(item) === year) && (!status || eventState(item, true).label === status));
  const list = usePages(selected, 9);
  const best = records.reduce<number | null>((place, record) => record.place === null ? place : Math.min(place ?? record.place, record.place), null);
  const counts = new Map<string, number>();
  for (const { item } of records.filter(({ item }) => item.status === "completed")) counts.set(item.category, (counts.get(item.category) || 0) + 1);
  const mostPlayed = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
  return <>
    <Heading title="Mis torneos">Aquí puedes ver los torneos en los que te has inscrito y consultar tus resultados.</Heading>
    <div className="pd-summary">
      <Summary label="Total de torneos" value={records.length} icon={Trophy} />
      <Summary label="Mejor resultado" value={placeLabel(best)} icon={Medal} />
      <Summary label="Categoría más jugada" value={mostPlayed || "—"} icon={CalendarDays} />
    </div>
    <div className="pd-panel pd-filter"><h2 className="pd-filter-title">Filtros:</h2>
      <Select label="Estado" blank="Todos los estados" value={status} options={["Inscrito", "En curso", "Finalizado", "Cancelado"]} onChange={(value) => { setStatus(value); list.change(1); }} />
      <Select label="Categoría" blank="Todas las categorías" value={category} options={CATEGORIES} onChange={(value) => { setCategory(value); list.change(1); }} />
      <Select label="Año" blank="Todos los años" value={year} options={years} onChange={(value) => { setYear(value); list.change(1); }} />
    </div>
    {selected.length ? <><div className="pd-table-wrap pd-tournaments-table" tabIndex={0} role="region" aria-label="Historial de torneos"><table className="pd-table">
      <thead><tr><th>Fecha</th><th>Torneo</th><th>Club</th><th>Categoría</th><th>Modalidad</th><th>Resultado</th><th>Estado</th><th><span className="pd-sr">Detalle</span></th></tr></thead>
      <tbody>{list.shown.map(({ item, place }) => <tr key={item.id}>
        <td><EventDate date={item.startsAt} /></td>
        <td><Link className="pd-table-user" href={tournamentHref(item.id)}>{item.name}</Link>{item.isSample && <small className="pd-sample">Ejemplo</small>}</td>
        <td>{item.clubName}</td><td><Badge color={item.category}>{item.category}</Badge></td><td>{item.modality}</td><td>{placeLabel(place)}</td>
        <td><StatusBadge item={item} personal /></td><td><RowLink href={tournamentHref(item.id)} label={`Ver torneo ${item.name}`} /></td>
      </tr>)}</tbody>
    </table></div><div className="pd-history-cards">
      {list.shown.map(({ item, place }) => <article className="pd-event-card" key={item.id}>
        <div className="pd-tags"><StatusBadge item={item} personal /><Badge color={item.category}>{item.category}</Badge>{item.isSample && <Badge>Ejemplo</Badge>}</div>
        <h2>{item.name}</h2><p>{item.clubName} · {item.modality}</p>
        <p className="pd-event-meta"><CalendarDays size={15} aria-hidden="true" /><EventDate date={item.startsAt} /></p>
        {place && <p>Resultado: <strong>{placeLabel(place)}</strong></p>}
        <Link className="pd-link" href={tournamentHref(item.id)} aria-label={`Ver torneo ${item.name}`}>Ver torneo <ArrowRight size={15} aria-hidden="true" /></Link>
      </article>)}
    </div></> : <div className="pd-panel"><Empty title={records.length ? "No hay torneos con esos filtros" : "Todavía no te has inscrito en un torneo"} icon={Trophy}>
      <Link className="pd-link" href="/panel/torneos">Explorar torneos <ArrowRight size={16} /></Link>
    </Empty></div>}
    <Pager {...list} />
  </>;
}

function Summary({ label, value, icon: Icon }: { label: string; value: ReactNode; icon: typeof Trophy }) {
  return <article className="pd-summary-card"><span className="pd-medallion"><Icon size={16} aria-hidden="true" /></span><div>{label}<strong>{value}</strong></div></article>;
}

function useOperation(mutate: Mutate) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  async function run(operation: Parameters<Mutate>[0], data: object, success: string) {
    if (busy) return false;
    setBusy(true);
    setMessage(null);
    try { await mutate(operation, data); setMessage({ ok: true, text: success }); return true; }
    catch (problem) { setMessage({ ok: false, text: problem instanceof Error ? problem.message : "No se pudo completar la acción." }); return false; }
    finally { setBusy(false); }
  }
  const feedback = message && <p className={`pd-feedback${message.ok ? "" : " pd-error"}`} role={message.ok ? "status" : "alert"}>{message.text}</p>;
  return { run, busy, feedback };
}

export function TournamentDetails({ state, id, mutate }: { state: PadelState; id: string; mutate: Mutate }) {
  const item = state.tournaments.find((target) => target.id === id);
  const { run, busy, feedback } = useOperation(mutate);
  if (!item) return <div className="pd-panel"><Empty title="No encontramos ese torneo" icon={Trophy}><Link className="pd-link" href="/panel/torneos">Explorar torneos</Link></Empty></div>;
  const entry = state.entries.find((row) => row.tournamentId === id && row.playerId === state.viewer?.id);
  const open = eventState(item).label === "Inscripciones abiertas";
  const time = new Intl.DateTimeFormat("es-CO", { hour: "numeric", minute: "2-digit", timeZone: "America/Bogota" }).format(new Date(item.startsAt));
  return <>
    <Heading title={item.name}>Organizado por {item.clubName}</Heading>
    <section className="pd-panel">
      <div className="pd-tags"><Badge color={item.category}>{item.category}</Badge><Badge>{item.modality}</Badge><StatusBadge item={item} />{item.isSample && <Badge>Torneo de ejemplo</Badge>}</div>
      <div className="pd-event-facts">
        <span><CalendarDays size={18} /><span><EventDate date={item.startsAt} /> · {time} (Colombia)</span></span>
        <span><MapPin size={18} />{item.location}</span>
        <span><Users size={18} />{item.enrolledCount} de {item.capacity} inscritos</span>
      </div>
      {item.description && <p className="pd-description">{item.description}</p>}
      {item.isSample && <p className="pd-muted">Este torneo es ficticio. Puedes probar la inscripción, pero no se realizará un evento real.</p>}
    </section>
    <section className="pd-panel">
      <h2 className="pd-subheading">Inscripción</h2>
      {entry ? <>
        <p className="pd-description">{item.status === "cancelled" ? "Estabas inscrito en este torneo, pero el club lo canceló." : "Ya estás inscrito en este torneo."}{entry.place ? ` Resultado: ${placeLabel(entry.place)}.` : ""}</p>
        <Link className="pd-link" href="/panel/mis-torneos">Ir a Mis torneos <ArrowRight size={16} /></Link>
      </> : !open ? <p className="pd-description">Este torneo no está recibiendo inscripciones.</p> :
        !state.viewer ? <Link className="pd-primary" href={loginTo(tournamentHref(id))}>Inicia sesión para inscribirte</Link> :
        state.viewer.role !== "player" ? <p className="pd-description">Solo se pueden inscribir cuentas de jugadores.</p> :
        !state.viewer.category ? <p className="pd-description">Antes de inscribirte, <Link className="pd-link" href="/panel/perfil">elige tu categoría inicial</Link>.</p> :
        state.viewer.category !== item.category ? <p className="pd-description">Este torneo requiere categoría <strong>{item.category}</strong>. Tu categoría actual es <strong>{state.viewer.category}</strong>.</p> :
          <form onSubmit={(event) => { event.preventDefault(); void run("enroll", { tournamentId: id }, "Inscripción confirmada."); }}><ActionButton busy={busy}>Inscribirme</ActionButton></form>}
      {feedback}
    </section>
  </>;
}

export function ClubPanel({ state, mutate }: { state: PadelState; mutate: Mutate }) {
  const owned = state.tournaments.filter((tournament) => tournament.isOwned).sort((a, b) => stamp(b) - stamp(a));
  const { run, busy, feedback } = useOperation(mutate);
  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const result = await run("tournaments", {
      name: fields.get("name"),
      location: fields.get("location"),
      description: fields.get("description"),
      startsAt: `${fields.get("startsAt")}:00-05:00`,
      category: fields.get("category"),
      modality: fields.get("modality"),
      capacity: Number(fields.get("capacity")),
    }, "Torneo publicado en el catálogo.");
    if (result) form.reset();
  }
  return <>
    <Heading title="Panel del club">{state.viewer?.clubName} · Publica torneos y administra las inscripciones y los resultados.</Heading>
    <section className="pd-panel">
      <h2 className="pd-subheading">Publicar un torneo</h2>
      <form className="pd-form" onSubmit={publish}>
        <div className="pd-fields">
          <label className="pd-field">Nombre del torneo<input name="name" required minLength={3} maxLength={100} placeholder="Ej. Copa de Pádel" /></label>
          <label className="pd-field">Sede o dirección<input name="location" required minLength={3} maxLength={120} placeholder="Ej. Cancha 1, Neiva" /></label>
          <label className="pd-field">Fecha y hora (Colombia)<input name="startsAt" type="datetime-local" required /></label>
          <label className="pd-field">Cupos individuales<input name="capacity" type="number" min={2} max={256} placeholder="Ej. 16" required /></label>
          <div className="pd-field"><label htmlFor="pd-event-category">Categoría</label><select id="pd-event-category" name="category" required defaultValue=""><option value="">Selecciona una categoría</option>{CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select></div>
          <div className="pd-field"><label htmlFor="pd-event-modality">Modalidad</label><select id="pd-event-modality" name="modality" required defaultValue=""><option value="">Selecciona una modalidad</option>{MODALITIES.map((item) => <option key={item}>{item}</option>)}</select></div>
          <label className="pd-field pd-field-full">Descripción (opcional)<textarea name="description" rows={3} maxLength={1000} placeholder="Formato, recomendaciones y detalles del torneo" /></label>
        </div>
        <ActionButton busy={busy}>Publicar torneo</ActionButton>
      </form>
      {feedback}
    </section>
    <section className="pd-panel">
      <h2 className="pd-subheading">Torneos del club</h2>
      {owned.length ? <div className="pd-club-list">{owned.map((item) => <ManagedTournament key={item.id} item={item} entries={state.entries.filter((entry) => entry.tournamentId === item.id)} mutate={mutate} />)}</div> :
        <Empty title="Aún no has publicado torneos" icon={Club}>Cuando publiques el primero, podrás gestionarlo aquí.</Empty>}
    </section>
  </>;
}

const statusNames: Record<TournamentStatus, string> = { open: "Abrir inscripciones", closed: "Cerrar inscripciones", completed: "Marcar como finalizado", cancelled: "Cancelar torneo" };

function ManagedTournament({ item, entries, mutate }: { item: Tournament; entries: Entry[]; mutate: Mutate }) {
  const [next, setNext] = useState("");
  const { run, busy, feedback } = useOperation(mutate);
  const options: TournamentStatus[] = item.status === "completed" || item.status === "cancelled" ? [] :
    [...(!hasStarted(item) ? [(item.status === "open" ? "closed" : "open") as TournamentStatus] : []),
      ...(hasStarted(item) ? ["completed" as const] : []), "cancelled"];
  return <article className="pd-club-event">
    <div className="pd-club-event-head"><div><h3>{item.name}</h3><span className="pd-muted">{item.enrolledCount} de {item.capacity} inscritos · <EventDate date={item.startsAt} /></span></div>
      <div className="pd-tags"><StatusBadge item={item} /><Link className="pd-link" href={tournamentHref(item.id)}>Ver torneo <ArrowRight size={14} /></Link></div></div>
    {options.length > 0 && <form className="pd-inline" onSubmit={async (event) => {
      event.preventDefault();
      if (next && await run("tournament-status", { tournamentId: item.id, status: next }, "Estado actualizado.")) setNext("");
    }}>
      <label className="pd-field">Cambiar estado<select required value={next} onChange={(event) => setNext(event.target.value)}><option value="">Selecciona una acción</option>{options.map((status) => <option key={status} value={status}>{statusNames[status]}</option>)}</select></label>
      <ActionButton busy={busy} disabled={!next}>Guardar estado</ActionButton>
    </form>}
    {entries.length > 0 && <details className="pd-club-details"><summary>Participantes ({entries.length})</summary>
      <ul>{entries.map((entry) => <li key={entry.playerId}>
        <strong>{entry.playerName}</strong>{item.status === "completed" ?
          <ResultForm item={item} entry={entry} mutate={mutate} /> : <span className="pd-muted">Inscrito/a</span>}
      </li>)}</ul>
    </details>}
    {feedback}
  </article>;
}

function ResultForm({ item, entry, mutate }: { item: Tournament; entry: Entry; mutate: Mutate }) {
  const { run, busy, feedback } = useOperation(mutate);
  return <div><form className="pd-result-form" onSubmit={(event) => {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get("place");
    void run("result", { tournamentId: item.id, playerId: entry.playerId, place: value ? Number(value) : null }, "Resultado guardado.");
  }}>
    <label className="pd-field">Puesto de {entry.playerName}<select name="place" defaultValue={entry.place ?? ""}>
      <option value="">Sin resultado</option>{Array.from({ length: item.enrolledCount }, (_, index) => <option key={index + 1} value={index + 1}>{placeLabel(index + 1)}</option>)}
    </select></label>
    <ActionButton busy={busy}>Guardar resultado</ActionButton>
  </form>{feedback}</div>;
}
