import { ChartNoAxesColumnIncreasing, TrendingUp, Trophy, UsersRound } from "lucide-react";
import Link from "next/link";
import { PublicFooter, PublicHeader } from "../components/public";
import "./public.css";

const features = [
  {
    icon: UsersRound,
    title: "Votos de jugadores",
    description: "La comunidad vota tu nivel de forma objetiva y transparente.",
  },
  {
    icon: ChartNoAxesColumnIncreasing,
    title: "Ranking justo",
    description: "Un sistema que refleja tu nivel real y te ayuda a mejorar.",
  },
  {
    icon: TrendingUp,
    title: "Evoluciona",
    description: "Sigue tu progreso y alcanza nuevos objetivos.",
  },
  {
    icon: Trophy,
    title: "Compite",
    description: "Participa en torneos y demuestra de qué estás hecho.",
  },
];

export default function HomePage() {
  return (
    <div className="pp-public">
      <PublicHeader page="inicio" />
      <main>
        <section className="pp-public-hero" aria-labelledby="public-hero-title">
          <div className="pp-public-hero-content">
            <h1 id="public-hero-title">La categoría justa<br />para <em>competir mejor</em></h1>
            <p>La comunidad vota tu nivel para crear un ranking justo y transparente.</p>
            <Link href="/panel/ranking" className="pp-public-button">Ver ranking</Link>
          </div>
        </section>
        <section className="pp-public-features" id="como-funciona" aria-label="Cómo funciona" tabIndex={-1}>
          {features.map(({ icon: Icon, title, description }) => (
            <article key={title} className="pp-public-feature">
              <span className="pp-public-feature-icon">
                <Icon size={20} strokeWidth={1.7} aria-hidden="true" />
              </span>
              <h2>{title}</h2>
              <p>{description}</p>
            </article>
          ))}
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
