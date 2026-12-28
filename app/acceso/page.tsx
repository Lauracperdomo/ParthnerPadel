import type { Metadata } from "next";
import { AccessForm, PublicFooter, PublicHeader } from "../../components/public";
import "../public.css";

export const metadata: Metadata = {
  title: "Acceso",
  description: "Inicia sesión o crea tu cuenta para participar en la comunidad de Parthner Pádel.",
};

const panelRoutes = new Set([
  "/panel/perfil",
  "/panel/ranking",
  "/panel/votos",
  "/panel/jugadores",
  "/panel/mis-torneos",
  "/panel/torneos",
  "/panel/club",
]);
const panelDetailRoute = /^\/panel\/(?:jugadores|torneos)\/[a-zA-Z0-9_-]+$/;

function getReturnPath(value: string | string[] | undefined) {
  if (typeof value !== "string" || /[\u0000-\u001f\u007f\\]/.test(value)) return undefined;
  const [path] = value.split(/[?#]/, 1);
  return panelRoutes.has(path) || panelDetailRoute.test(path) ? value : undefined;
}

export default async function AccessPage({
  searchParams,
}: {
  searchParams: Promise<{ modo?: string | string[]; volver?: string | string[] }>;
}) {
  const { modo, volver } = await searchParams;
  const registering = modo === "registro";

  return (
    <div className="pp-public pp-public-access">
      <PublicHeader page="acceso" />
      <main className="pp-access-main">
        <section className="pp-access-panel" aria-labelledby="access-title">
          <h1 id="access-title">{registering ? "Crear cuenta" : "Iniciar sesión"}</h1>
          <p>
            {registering
              ? "Únete a la comunidad y elige tu categoría para empezar."
              : "¡Bienvenido de nuevo! Inicia sesión para acceder a tu cuenta."}
          </p>
          <AccessForm key={registering ? "registro" : "sesion"} registering={registering} returnPath={getReturnPath(volver)} />
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
