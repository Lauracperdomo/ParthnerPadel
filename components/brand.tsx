import Link from "next/link";

export function Brand({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      aria-label="Pádel, inicio"
      className={className}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "0.46em",
        color: "var(--brand-color, var(--text, #f4f7ff))",
        fontFamily: "var(--font-display, sans-serif)",
        fontSize: "var(--brand-size, 1.6rem)",
        fontWeight: 700,
        letterSpacing: "-0.04em",
        lineHeight: 1,
        textDecoration: "none",
      }}
    >
      <svg aria-hidden="true" focusable="false" width="1.15em" height="1.15em" viewBox="0 0 32 32">
        <circle cx="16" cy="16" r="15" fill="var(--accent, #c6ff32)" />
        <path
          d="M11 2.8C5.1 8.5 8.3 20.6 18.6 23.8V15a5 5 0 0 1 5-5h6.2"
          fill="none"
          stroke="var(--brand-cutout, var(--bg, #08152b))"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2.6"
        />
      </svg>
      <span>Pádel</span>
    </Link>
  );
}
