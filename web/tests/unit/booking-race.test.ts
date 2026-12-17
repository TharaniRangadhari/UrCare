import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { db } from "@/db";
import * as t from "@/db/schema";
import { freeSlot } from "./support/helpers";

const run = promisify(execFile);
const root = path.resolve(import.meta.dirname, "../..");
const tsxCli = path.join(root, "node_modules/tsx/dist/cli.mjs");
const worker = path.join(root, "tests/unit/support/book-worker.ts");

describe("Simultaneous bookings (DC-08)", () => {
  it(
    "UT-BKG-21 (DC-08) six separate processes booking one slot at the same instant: exactly one wins",
    async () => {
      const WORKERS = 6;
      const slot = freeSlot("dr-sione-taufa");
      // Give every process time to start (tsx compiles on start), then all go at once.
      const startAt = Date.now() + 6000;

      const results = await Promise.all(
        Array.from({ length: WORKERS }, (_, i) =>
          run(
            process.execPath,
            [tsxCli, "--conditions=react-server", worker, slot.id, `race${i}@example.test`, String(startAt)],
            { cwd: root, env: { ...process.env }, timeout: 60_000 },
          ).then(({ stdout }) => JSON.parse(stdout.trim().split("\n").pop()!) as { ok: boolean }),
        ),
      );

      const winners = results.filter((r) => r.ok).length;
      expect(winners).toBe(1);

      // The database agrees: one appointment holds the slot, and only one race booking exists.
      const holder = db.select().from(t.slots).where(eq(t.slots.id, slot.id)).get()?.appointmentId;
      expect(holder).toBeTruthy();
      const raceAppointments = db
        .select({ id: t.appointments.id, email: t.patients.email })
        .from(t.appointments)
        .innerJoin(t.patients, eq(t.appointments.patientId, t.patients.id))
        .all()
        .filter((a) => a.email?.startsWith("race"));
      expect(raceAppointments).toHaveLength(1);
      expect(raceAppointments[0].id).toBe(holder);
    },
    90_000,
  );
});
