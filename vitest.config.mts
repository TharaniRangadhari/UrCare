import path from "node:path";
import { defineConfig } from "vitest/config";

// Unit and integration tests for the server logic in src/lib and src/db.
// Browser tests live in tests/e2e and run with Playwright (see playwright.config.ts).
export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      // "server-only" throws outside Next's server build; it's a no-op in tests.
      "server-only": path.resolve(import.meta.dirname, "tests/unit/support/empty.ts"),
    },
  },
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts"],
    setupFiles: ["tests/unit/support/setup.ts"],
    pool: "forks",
    reporters: ["default"],
  },
});
