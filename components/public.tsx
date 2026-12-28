"use client";

import { Eye, EyeOff, Menu, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Brand } from "./brand";
import { authClient } from "../lib/auth-client";

const publicLinks = [
  { href: "/", label: "Inicio" },
  { href: "/panel/ranking", label: "Ranking" },
  { href: "/panel/torneos", label: "Torneos" },
  { href: "/#como-funciona", label: "Cómo funciona" },
] as const;

export function PublicHeader({ page }: { page: "inicio" | "acceso" }) {
  const [open, setOpen] = useState(false);
  const header = useRef<HTMLElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    function closeOutside(event: PointerEvent) {
      if (event.target instanceof Node && !header.current?.contains(event.target)) setOpen(false);
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    }

    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  return (
    <header className="pp-public-header" ref={header}>
      <Brand className="pp-public-brand" />
      <button
        ref={button}
        type="button"
        className="pp-public-menu-trigger"
        aria-label={open ? "Cerrar menú" : "Abrir menú"}
        aria-expanded={open}
        aria-controls="pp-public-menu"
        onClick={() => setOpen(!open)}
      >
        {open ? <X size={23} aria-hidden="true" /> : <Menu size={23} aria-hidden="true" />}
      </button>
      <nav
        id="pp-public-menu"
        className="pp-public-nav"
        aria-label="Navegación principal"
        data-open={open}
      >
        {publicLinks.map(({ href, label }) => (
          <Link
            href={href}
            key={href}
            aria-current={page === "inicio" && href === "/" ? "page" : undefined}
            onClick={() => setOpen(false)}
          >
            {label}
          </Link>
        ))}
        <Link
          href="/acceso"
          className="pp-public-button pp-public-mobile-access"
          aria-current={page === "acceso" ? "page" : undefined}
          onClick={() => setOpen(false)}
        >
          Iniciar sesión
        </Link>
      </nav>
      <Link
        href="/acceso"
        className="pp-public-button pp-public-desktop-access"
        aria-current={page === "acceso" ? "page" : undefined}
      >
        Iniciar sesión
      </Link>
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="pp-public-footer">
      <small>© Parthner Pádel</small>
    </footer>
  );
}

function authErrorMessage(error: { code?: string; status?: number }, registering: boolean) {
  if (error.status === 429) return "Has hecho demasiados intentos. Espera un momento antes de volver a intentarlo.";
  switch (error.code) {
    case "USER_ALREADY_EXISTS":
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      return "Ya existe una cuenta con ese correo electrónico. Puedes iniciar sesión.";
    case "INVALID_EMAIL":
      return "Introduce un correo electrónico válido.";
    case "INVALID_NAME":
      return "Escribe un nombre de hasta 70 caracteres.";
    case "INVALID_EMAIL_OR_PASSWORD":
    case "INVALID_PASSWORD":
    case "USER_NOT_FOUND":
      return "El correo electrónico o la contraseña no son correctos.";
    case "PASSWORD_TOO_SHORT":
      return "La contraseña debe tener al menos 8 caracteres.";
    case "PASSWORD_TOO_LONG":
      return "La contraseña no puede superar los 128 caracteres.";
    default:
      return registering
        ? "No pudimos crear tu cuenta. Inténtalo de nuevo."
        : "No pudimos iniciar sesión. Inténtalo de nuevo.";
  }
}

export function AccessForm({ registering, returnPath }: { registering: boolean; returnPath?: string }) {
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  const modeQuery = new URLSearchParams();
  if (!registering) modeQuery.set("modo", "registro");
  if (returnPath) modeQuery.set("volver", returnPath);
  const query = modeQuery.toString();
  const alternate = query ? `/acceso?${query}` : "/acceso";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "").trim();
    const password = String(data.get("password") ?? "");
    const name = String(data.get("name") ?? "").trim().replace(/\s+/g, " ");

    if (registering && !name) {
      setError("Introduce tu nombre para crear tu cuenta.");
      return;
    }
    if (registering && [...name].length > 70) {
      setError("Escribe un nombre de hasta 70 caracteres.");
      return;
    }

    setError("");
    setPending(true);
    try {
      const { error: authError } = registering
        ? await authClient.signUp.email({ email, password, name })
        : await authClient.signIn.email({ email, password });

      if (!authError) {
        // Reload the panel so layout and server components read the new session cookie.
        window.location.replace(!registering && returnPath ? returnPath : "/panel/perfil");
        return;
      }

      setError(authErrorMessage(authError, registering));
    } catch {
      setError("No pudimos conectarnos. Revisa tu conexión e inténtalo de nuevo.");
    }
    setPending(false);
  }

  return (
    <form className="pp-access-form" onSubmit={submit} aria-busy={pending}>
      <div className="pp-access-fields">
        {registering && (
          <div className="pp-access-field pp-access-name">
            <label className="pp-sr-only" htmlFor="access-name">Nombre</label>
            <input id="access-name" name="name" autoComplete="name" placeholder="Introduce tu nombre" required />
          </div>
        )}
        <div className="pp-access-field">
          <label className="pp-sr-only" htmlFor="access-email">Correo electrónico</label>
          <input
            id="access-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="Introduce tu correo electrónico"
            maxLength={254}
            required
          />
        </div>
        <div className="pp-access-field pp-access-password">
          <label className="pp-sr-only" htmlFor="access-password">Contraseña</label>
          <input
            id="access-password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete={registering ? "new-password" : "current-password"}
            placeholder="Introduce tu contraseña"
            aria-describedby={registering ? "access-password-hint" : undefined}
            minLength={8}
            maxLength={128}
            required
          />
          <button
            type="button"
            aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
            onClick={() => setShowPassword(!showPassword)}
          >
            {showPassword ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
          </button>
        </div>
      </div>
      {registering && <p className="pp-access-hint" id="access-password-hint">Usa al menos 8 caracteres en tu contraseña.</p>}
      {error && <p className="pp-access-error" role="alert">{error}</p>}
      <div className="pp-access-actions">
        <button type="submit" className="pp-public-button" disabled={pending}>
          {pending ? (registering ? "Creando cuenta…" : "Iniciando sesión…") : (registering ? "Crear cuenta" : "Iniciar sesión")}
        </button>
        <Link href={alternate} className="pp-public-button pp-public-button-secondary">
          {registering ? "Volver a iniciar sesión" : "Registrarse"}
        </Link>
      </div>
    </form>
  );
}
