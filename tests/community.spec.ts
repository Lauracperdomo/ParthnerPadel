import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";

const password = process.env.PADEL_E2E_PASSWORD!;
const artifacts = process.env.PADEL_ARTIFACTS;
const captures = new Map<string, Buffer>();

async function screenshot(page: Page, name: string) {
  if (!artifacts) return;
  await page.evaluate(() => window.scrollTo(0, 0));
  captures.set(name, await page.screenshot({ fullPage: true, animations: "disabled" }));
}

async function signIn(page: Page, email: string, back?: string) {
  await page.goto(`/acceso${back ? `?volver=${encodeURIComponent(back)}` : ""}`);
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Iniciar sesión", exact: true }).click();
  await expect(page).toHaveURL(/\/panel\//);
}

test("un club publica y un jugador se registra, vota y se inscribe", async ({ browser, page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /La categoría justa/ })).toBeVisible();
  await screenshot(page, "padel_portada_escritorio");

  const club = await browser.newPage({ locale: "es-CO" });
  await signIn(club, "club@example.test", "/panel/club");
  await expect(club.getByRole("heading", { name: "Panel del club" })).toBeVisible();
  await club.getByLabel("Nombre del torneo").fill("Copa Horizonte");
  await club.getByLabel("Sede o dirección").fill("Cancha central, Bogotá");
  await club.getByLabel("Fecha y hora (Colombia)").fill(new Date(Date.now() + 10 * 86400_000).toISOString().slice(0, 16));
  await club.getByLabel("Cupos individuales").fill("12");
  await club.getByLabel("Categoría", { exact: true }).selectOption("5ta");
  await club.getByLabel("Modalidad").selectOption("Mixto");
  await club.getByRole("button", { name: "Publicar torneo" }).click();
  await expect(club.getByRole("status")).toHaveText("Torneo publicado en el catálogo.");
  const tournamentPath = await club.getByRole("link", { name: "Ver torneo" }).getAttribute("href");
  expect(tournamentPath).toMatch(/^\/panel\/torneos\//);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Abrir menú" }).click();
  await expect(page.getByRole("navigation", { name: "Navegación principal" })).toBeVisible();
  await page.getByRole("link", { name: "Iniciar sesión", exact: true }).filter({ visible: true }).click();
  await page.getByRole("link", { name: "Registrarse" }).click();
  await page.getByLabel("Nombre", { exact: true }).fill("Lucía Herrera");
  await page.getByLabel("Correo electrónico").fill("lucia@example.test");
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(page.getByRole("heading", { name: "Mi perfil" })).toBeVisible();
  await page.getByLabel("Categoría inicial", { exact: true }).selectOption("5ta");
  await page.getByRole("button", { name: "Guardar categoría" }).click();
  await expect(page.getByText("Categoría 5ta", { exact: true })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await screenshot(page, "padel_perfil_celular");

  await page.getByRole("button", { name: "Abrir navegación" }).click();
  await page.getByRole("link", { name: "Buscar jugadores", exact: true }).click();
  await page.getByRole("searchbox").fill("Nicolas");
  await page.getByRole("button", { name: "Buscar", exact: true }).click();
  await page.getByRole("link", { name: "Ver perfil de Nicolás Rojas" }).click();
  await page.getByLabel("Categoría del voto").selectOption("5ta");
  await page.getByRole("button", { name: "Guardar voto" }).click();
  await expect(page.getByRole("status")).toHaveText("Tu voto se guardó correctamente.");
  await page.getByLabel("Categoría del voto").selectOption("6ta");
  await page.getByRole("button", { name: "Actualizar voto" }).click();
  await expect(page.getByRole("status")).toHaveText("Tu voto se guardó correctamente.");
  await page.goto("/panel/votos");
  await expect(page.getByRole("row").filter({ hasText: "Nicolás Rojas" })).toHaveCount(1);
  await page.getByRole("link", { name: "Abrir perfil de Nicolás Rojas" }).click();
  await expect(page.getByRole("heading", { name: "Nicolás Rojas" })).toBeVisible();
  await page.goto("/panel/ranking");
  const scoredRow = page.getByRole("row").filter({ hasText: "Nicolás Rojas" });
  await expect(scoredRow).toContainText("100");
  await expect(scoredRow).toContainText("6ta");

  await page.goto(tournamentPath!);
  await page.getByRole("button", { name: "Inscribirme" }).click();
  await expect(page.getByRole("status")).toHaveText("Inscripción confirmada.");
  await page.getByRole("link", { name: "Ir a Mis torneos" }).click();
  await expect(page.getByRole("article").filter({ hasText: "Copa Horizonte" })).toContainText("Inscrito");
  await club.reload();
  await club.getByText("Participantes (1)", { exact: true }).click();
  await expect(club.getByText("Lucía Herrera", { exact: true })).toBeVisible();
  await screenshot(club, "padel_club_e_inscripciones");

  await page.getByRole("button", { name: "Abrir navegación" }).click();
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/panel/mis-torneos");
  await expect(page.getByRole("heading", { name: "Inicia sesión para continuar" })).toBeVisible();

  await signIn(page, "jugador@example.test", tournamentPath!);
  await expect(page.getByRole("heading", { name: "Copa Horizonte" })).toBeVisible();
  await expect(page.getByText("Tu categoría actual es", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: "Inscribirme" })).toHaveCount(0);
  await club.close();
  if (artifacts) {
    await mkdir(artifacts, { recursive: true });
    await Promise.all([...captures].map(([name, image]) => writeFile(join(artifacts, `${name}.png`), image)));
  }
});
