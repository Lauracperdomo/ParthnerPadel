"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CalendarDays, CircleUserRound, Club, LogIn, LogOut, Menu, Search, Trophy, Vote, X, ChartNoAxesColumnIncreasing, LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { type PadelState } from "@/lib/contracts";
import { Brand } from "@/components/brand";
import { Avatar, Empty, loginTo } from "@/components/panel-ui";
import { PlayerDetails, PlayerSearch, Profile, Ranking, VoteHistory } from "@/components/panel-players";
import { ClubPanel, MyTournaments, TournamentCatalog, TournamentDetails } from "@/components/panel-tournaments";

export type PanelPage = "perfil" | "ranking" | "votos" | "jugadores" | "mis-torneos" | "torneos" | "club";
export type Mutate = (operation: "profile" | "vote" | "tournaments" | "enroll" | "tournament-status" | "result", body: object) => Promise<void>;

const links = [
  { page: "perfil", label: "Mi perfil", icon: CircleUserRound },
  { page: "ranking", label: "Ranking", icon: ChartNoAxesColumnIncreasing },
  { page: "votos", label: "Mis votos", icon: Vote },
  { page: "jugadores", label: "Buscar jugadores", icon: Search },
  { page: "mis-torneos", label: "Mis torneos", icon: Trophy },
  { page: "torneos", label: "Torneos", icon: CalendarDays },
  { page: "club", label: "Panel del club", icon: Club },
] as const;

const NO_STATE = "No pudimos cargar el panel. Inténtalo de nuevo.";

async function fetchState(signal?: AbortSignal): Promise<PadelState> {
  const response = await fetch("/api/padel/state", { cache: "no-store", signal });
  if (!response.ok) throw new Error(NO_STATE);
  return response.json();
}

export function Dashboard({ page, detail }: { page: PanelPage; detail?: string }) {
  const router = useRouter();
  const [state, setState] = useState<PadelState | null>(null);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const [drawer, setDrawer] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const closeMenu = useRef<HTMLButtonElement>(null);
  const openMenu = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  const path = `/panel/${page}${detail ? `/${encodeURIComponent(detail)}` : ""}`;
  const viewer = state?.viewer;

  useEffect(() => {
    const controller = new AbortController();
    fetchState(controller.signal).then(setState).catch(() => {
      if (!controller.signal.aborted) setError(NO_STATE);
    });
    return () => controller.abort();
  }, [reload]);

  useEffect(() => {
    if (!drawer) {
      if (wasOpen.current) openMenu.current?.focus();
      return;
    }
    wasOpen.current = true;
    closeMenu.current?.focus();
    const keydown = (event: KeyboardEvent) => { if (event.key === "Escape") setDrawer(false); };
    const desktop = window.matchMedia("(min-width: 741px)");
    const resized = () => { if (desktop.matches) setDrawer(false); };
    desktop.addEventListener("change", resized);
    window.addEventListener("keydown", keydown);
    return () => {
      desktop.removeEventListener("change", resized);
      window.removeEventListener("keydown", keydown);
    };
  }, [drawer]);

  const mutate: Mutate = async (operation, body) => {
    const response = await fetch(`/api/padel/${operation}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      const problem = await response.json().catch(() => null);
      throw new Error(typeof problem?.error === "string" ? problem.error : "No se pudo completar la acción.");
    }
    try { setState(await response.json()); } catch { setError(NO_STATE); }
  };

  async function logout() {
    setSigningOut(true);
    setLogoutError("");
    try {
      const { error: authError } = await authClient.signOut();
      if (authError) throw authError;
      setState(null);
      setDrawer(false);
      router.replace("/");
    } catch {
      setLogoutError("No pudimos cerrar la sesión. Inténtalo de nuevo.");
      setSigningOut(false);
    }
  }

  const backTo = detail ? `/panel/${page}` : "/";
  const needsAccount = ["perfil", "votos", "mis-torneos", "club"].includes(page);
  let content = null;
  if (error) content = <div className="pd-panel"><Empty title={error}><button type="button" className="pd-secondary" onClick={() => { setError(""); setState(null); setReload((n) => n + 1); }}>Volver a intentar</button></Empty></div>;
  else if (!state) content = <div className="pd-panel pd-loading" role="status"><LoaderCircle className="pd-spin" size={23} /> Cargando el panel…</div>;
  else if (needsAccount && !viewer) content = <div className="pd-panel"><Empty title="Inicia sesión para continuar" icon={LogIn}><Link className="pd-primary" href={loginTo(path)}>Iniciar sesión</Link></Empty></div>;
  else if (page === "perfil" && viewer) content = <Profile viewer={viewer} state={state} mutate={mutate} />;
  else if (page === "ranking") content = <Ranking players={state.players} />;
  else if (page === "votos") content = <VoteHistory state={state} />;
  else if (page === "jugadores") content = detail ? <PlayerDetails state={state} id={detail} mutate={mutate} /> : <PlayerSearch players={state.players} />;
  else if (page === "mis-torneos") content = <MyTournaments state={state} />;
  else if (page === "torneos") content = detail ? <TournamentDetails state={state} id={detail} mutate={mutate} /> : <TournamentCatalog tournaments={state.tournaments} />;
  else if (page === "club") content = viewer?.role === "club" ? <ClubPanel state={state} mutate={mutate} /> :
    <div className="pd-panel"><Empty title="Esta sección es para clubes habilitados" icon={Club}>La publicación de torneos requiere una cuenta autorizada por la administración de la comunidad.</Empty></div>;

  return <div className="pd-shell">
    {drawer && <button className="pd-side-scrim" tabIndex={-1} aria-label="Cerrar navegación" onClick={() => setDrawer(false)} />}
    <aside id="panel-navegacion" className="pd-side" data-open={drawer}>
      <div className="pd-sidebar-top"><div className="pd-brand"><Brand /></div>
        <button type="button" ref={closeMenu} className="pd-drawer-close" aria-label="Cerrar navegación" onClick={() => setDrawer(false)}><X size={20} /></button>
      </div>
      <nav className="pd-side-nav" aria-label="Secciones de Pádel">
        {links.filter(({ page: target }) => target !== "club" || viewer?.role === "club").map(({ page: target, label, icon: Icon }) =>
          <Link className="pd-nav-link" key={target} href={`/panel/${target}`} aria-current={page === target ? "page" : undefined} onClick={() => setDrawer(false)}><Icon aria-hidden="true" />{label}</Link>)}
        {viewer ? <button className="pd-nav-link" type="button" onClick={logout} disabled={signingOut}><LogOut aria-hidden="true" />{signingOut ? "Cerrando sesión…" : "Cerrar sesión"}</button> :
          <Link className="pd-nav-link" href={loginTo(path)}><LogIn aria-hidden="true" />Iniciar sesión</Link>}
      </nav>
      {logoutError && <p className="pd-feedback pd-error" role="alert">{logoutError}</p>}
      <div className="pd-side-art"><strong>Juega, vota y construye un ranking más justo.</strong></div>
    </aside>
    <main id="contenido" className="pd-main" inert={drawer}>
      <header className="pd-top">
        <Link className="pd-back" href={backTo}><ArrowLeft size={20} aria-hidden="true" /> Atrás</Link>
        <div className="pd-mobile-brand"><Brand /></div>
        <div className="pd-utility">
          <Link className="pd-utility-icon" href="/panel/jugadores" aria-label="Buscar jugadores"><Search size={22} /></Link>
          {viewer ? <Link className="pd-account" href={viewer.role === "club" ? "/panel/club" : "/panel/perfil"} aria-label={`Cuenta de ${viewer.name}`}><Avatar name={viewer.name} /><span><strong>{viewer.name}</strong><small>{viewer.role === "club" ? "Cuenta de club" : viewer.category || "Sin categoría"}</small></span></Link> :
            <Link className="pd-account-signin" href={loginTo(path)}>Iniciar sesión</Link>}
          <button type="button" ref={openMenu} className="pd-mobile-menu" aria-label="Abrir navegación" aria-controls="panel-navegacion" aria-expanded={drawer} onClick={() => setDrawer(true)}><Menu size={23} /></button>
        </div>
      </header>
      {detail && <Link className="pd-detail-back" href={backTo}><ArrowLeft size={17} /> {page === "jugadores" ? "Buscar jugadores" : "Ver torneos"}</Link>}
      {content}
      <footer className="pd-foot"><span>© Parthner Pádel</span></footer>
    </main>
  </div>;
}
