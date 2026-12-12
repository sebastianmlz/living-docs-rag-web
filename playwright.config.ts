import { defineConfig, devices } from "@playwright/test";

import { API_URL } from "./e2e/support/api";

// Se prueba la app ya construida, como en producción, en un puerto propio para no chocar con
// `pnpm dev` (Next permite un solo `next dev` por proyecto, pero sí un build a la vez).
const PORT = 3100;
const BASE_URL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./e2e",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // Salida corta: los agentes leen solo los fallos.
  reporter: process.env.CI ? "github" : "line",
  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `pnpm build && pnpm start --port ${PORT}`,
    url: `${BASE_URL}/es`,
    reuseExistingServer: false,
    timeout: 180_000,
    // NEXT_PUBLIC_* se fija al construir: por eso el build va acá y no aparte.
    env: { NEXT_PUBLIC_API_URL: API_URL },
  },
});
