"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, ChevronDown, ChevronRight, CircleAlert, LoaderCircle, Search, type LucideIcon } from "lucide-react";
import { useState, type ReactNode } from "react";

export function loginTo(path: string) { return `/acceso?volver=${encodeURIComponent(path)}`; }

export function Heading({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return <header className="pd-heading"><div><h1>{title}</h1><p>{children}</p></div>{action}</header>;
}

export function Avatar({ name, large = false }: { name: string; large?: boolean }) {
  const letters = name.trim().split(/\s+/).slice(0, 2).map((part) => Array.from(part)[0]).join("").toLocaleUpperCase("es");
  const hue = [...name].reduce((value, char) => value * 7 + char.charCodeAt(0), 0) % 4;
  return <span aria-hidden="true" className={`pd-avatar pd-avatar-${hue}${large ? " pd-avatar-large" : ""}`}>{letters || "?"}</span>;
}

export function Badge({ children, color }: { children: ReactNode; color?: string | null }) {
  return <span className="pd-badge" data-color={color || undefined}>{children}</span>;
}

export function Select({ label, value, options, onChange, blank }: {
  label: string; value: string; options: readonly (string | { value: string; label: string })[]; onChange: (value: string) => void; blank?: string;
}) {
  return <label className="pd-select"><span className="pd-sr">{label}</span>
    <select value={value} onChange={(event) => onChange(event.target.value)}>
      {blank && <option value="">{blank}</option>}
      {options.map((option) => typeof option === "string" ? <option key={option}>{option}</option> :
        <option key={option.value} value={option.value}>{option.label}</option>)}
    </select><ChevronDown size={16} aria-hidden="true" />
  </label>;
}

export function SearchBox({ value, onChange, placeholder = "Buscar por nombre…" }: {
  value: string; onChange: (value: string) => void; placeholder?: string;
}) {
  return <label className="pd-search"><Search size={17} aria-hidden="true" /><span className="pd-sr">{placeholder}</span>
    <input type="search" value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} />
  </label>;
}

export function Empty({ title, children, icon: Icon = CircleAlert }: { title: string; children?: ReactNode; icon?: LucideIcon }) {
  return <div className="pd-empty"><span className="pd-medallion"><Icon size={22} aria-hidden="true" /></span><h2>{title}</h2>{children && <div>{children}</div>}</div>;
}

export function SideNote({ title, icon: Icon, children }: { title: string; icon: LucideIcon; children: ReactNode }) {
  return <aside className="pd-note"><span className="pd-medallion"><Icon size={22} aria-hidden="true" /></span><h2>{title}</h2>{children}</aside>;
}

export function RowLink({ href, label }: { href: string; label: string }) {
  return <Link className="pd-row-link" href={href} aria-label={label}><ChevronRight size={19} aria-hidden="true" /></Link>;
}

export function Pager({ page, pages, change }: { page: number; pages: number; change: (page: number) => void }) {
  if (pages <= 1) return null;
  const visible = [...new Set([1, page - 1, page, page + 1, pages])].filter((n) => n > 0 && n <= pages);
  return <nav className="pd-pager" aria-label="Paginación">
    <button type="button" disabled={page === 1} onClick={() => change(page - 1)}><ArrowLeft size={16} /><span>Anterior</span></button>
    {visible.map((n, i) => <span className="pd-pager-item" key={n}>{i > 0 && n - visible[i - 1] > 1 && <span aria-hidden="true">…</span>}
      <button type="button" aria-label={`Página ${n}`} aria-current={page === n ? "page" : undefined} onClick={() => change(n)}>{n}</button>
    </span>)}
    <button type="button" disabled={page === pages} onClick={() => change(page + 1)}><span>Siguiente</span><ArrowRight size={16} /></button>
  </nav>;
}

export function usePages<T>(items: T[], size: number) {
  const [selected, setSelected] = useState(1);
  const pages = Math.ceil(items.length / size);
  const page = Math.max(1, Math.min(selected, pages));
  return { shown: items.slice((page - 1) * size, page * size), page, pages, change: setSelected };
}

export function ActionButton({ children, busy, disabled }: { children: ReactNode; busy?: boolean; disabled?: boolean }) {
  return <button type="submit" className="pd-primary" disabled={busy || disabled}>{busy && <LoaderCircle size={16} className="pd-spin" aria-hidden="true" />}{children}</button>;
}

export function EventDate({ date }: { date: string }) {
  const parsed = new Date(date);
  const formatted = Number.isFinite(parsed.getTime()) ? new Intl.DateTimeFormat("es-CO", {
    day: "numeric", month: "short", year: "numeric", timeZone: date.length === 10 ? "UTC" : "America/Bogota",
  }).format(parsed) : "Por definir";
  return <time dateTime={date}>{formatted}</time>;
}
