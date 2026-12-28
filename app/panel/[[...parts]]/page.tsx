import { notFound } from "next/navigation";
import { Dashboard, type PanelPage } from "@/components/dashboard";
import "./panel.css";

const pages = ["perfil", "ranking", "votos", "jugadores", "mis-torneos", "torneos", "club"] as const;

export default async function PanelRoute({ params }: { params: Promise<{ parts?: string[] }> }) {
  const { parts = [] } = await params;
  const page = parts[0] ?? "perfil";
  if (!pages.includes(page as PanelPage) || parts.length > 2 || (parts.length === 2 && !["jugadores", "torneos"].includes(page))) {
    notFound();
  }
  return <Dashboard key={parts.join("/")} page={page as PanelPage} detail={parts[1]} />;
}
