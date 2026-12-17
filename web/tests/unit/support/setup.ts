// Runs before every unit test file.
// - Points the app at a throwaway SQLite file for this test file.
// - Stubs the Next.js request/caching APIs the server code calls.
// - Resets the database to the seed data before every test, so tests are independent.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeEach, vi } from "vitest";

const file = path.join(
  os.tmpdir(),
  `urcare-test-${process.pid}-${Math.random().toString(36).slice(2)}.db`,
);
process.env.DATABASE_FILE = file;

// The email of the "signed-in" patient, read by getSignedInEmail() via cookies().
declare global {
  var __testEmail: string | null | undefined;
}
globalThis.__testEmail = null;

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === "urcare_demo_email" && globalThis.__testEmail
        ? { name, value: encodeURIComponent(globalThis.__testEmail) }
        : undefined,
  }),
}));
vi.mock("next/cache", () => ({
  cacheTag: () => {},
  cacheLife: () => {},
  updateTag: () => {},
  revalidateTag: () => {},
}));
vi.mock("next/server", () => ({ connection: async () => {} }));

beforeEach(async () => {
  globalThis.__testEmail = null;
  const { db } = await import("@/db");
  const { prepareDatabase } = await import("@/db/prepare");
  prepareDatabase(db, { reset: true });
});

afterAll(async () => {
  const { db } = await import("@/db");
  db.$client.close();
  for (const f of [file, `${file}-wal`, `${file}-shm`]) fs.rmSync(f, { force: true });
});
