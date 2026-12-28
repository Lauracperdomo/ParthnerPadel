import { randomBytes } from "node:crypto";
import { defineConfig, devices } from "@playwright/test";

const port = 3211;
const baseURL = `http://127.0.0.1:${port}`;
process.env.PADEL_E2E_PASSWORD ??= randomBytes(18).toString("base64url");

export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  timeout: 65_000,
  workers: 1,
  use: { ...devices["Desktop Chrome"], locale: "es-CO", baseURL, trace: "retain-on-failure", actionTimeout: 10_000 },
  webServer: {
    command: `node tests/prepare-browser.mjs && npm run build && npm start -- --hostname 127.0.0.1 --port ${port}`,
    url: baseURL,
    env: { DATABASE_URL: "", PGLITE_PATH: `.pglite-e2e-${process.pid}`, PADEL_BUILD_DIR: ".next-e2e", BETTER_AUTH_URL: baseURL },
    timeout: 120_000,
  },
});
