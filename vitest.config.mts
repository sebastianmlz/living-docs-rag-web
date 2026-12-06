import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";
import { defineConfig } from "vitest/config";

// Tests unitarios de lógica pura y componentes síncronos, junto al código (`*.test.ts(x)` en src/).
// Los criterios de aceptación se prueban con Playwright en e2e/.
export default defineConfig({
  plugins: [tsconfigPaths(), react()],
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
    // Antes de la primera feature no hay tests: que eso no rompa el CI.
    passWithNoTests: true,
  },
});
