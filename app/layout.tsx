import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "@fontsource/poppins/latin-400.css";
import "@fontsource/poppins/latin-500.css";
import "@fontsource/poppins/latin-600.css";
import "@fontsource/poppins/latin-700.css";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Parthner Pádel | Tu comunidad de pádel", template: "%s | Parthner Pádel" },
  description: "Vota por la categoría de los jugadores, consulta el ranking de la comunidad y compite en torneos de tu nivel.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="es"><body>{children}</body></html>;
}
