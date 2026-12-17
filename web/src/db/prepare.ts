// Applies migrations and loads the fake seed data. Used by the setup script
// (npm run db:setup / db:reset) and by the automated tests.

import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import path from "node:path";
import type { Db } from "./open";
import * as t from "./schema";
import {
  appointments as seedAppointments,
  clinicianQueue,
  clinicians as seedClinicians,
  currentPatient,
  intakes as seedIntakes,
  priceOptions as seedPrices,
  slots as seedSlots,
  visitSummaries as seedSummaries,
} from "./seed-data";

// Extra details the seed file doesn't hold (all fictional).
const patientDetails: Record<string, { dob: string; gp?: string; email?: string }> = {
  "pt-001": { dob: "1992-05-14", gp: currentPatient.enrolledGp, email: currentPatient.email },
  "pt-002": { dob: "2019-03-02", gp: currentPatient.enrolledGp },
  "pt-010": { dob: "1998-08-20" },
  "pt-011": { dob: "1965-02-11", gp: "Te Awa Health (fictional)" },
  "pt-012": { dob: "1985-06-30", gp: "Lakeside Family Doctors (fictional)" },
};

function seed(db: Db) {
  db.transaction((tx) => {
    tx.insert(t.clinicians)
      .values(
        seedClinicians.map((c) => ({
          id: c.id,
          name: c.name,
          role: c.role,
          council: c.council,
          registrationNumber: c.registrationNumber,
          registrationStatus: c.registrationStatus,
          languages: c.languages,
          specialties: c.specialties,
          interests: c.interests,
          suburb: c.location.suburb,
          city: c.location.city,
          region: c.location.region,
          bio: c.bio,
          rating: c.rating,
          reviews: c.reviews,
          modes: c.modes,
        })),
      )
      .run();

    tx.insert(t.priceOptions)
      .values(
        seedPrices.map((p, i) => ({
          id: p.id,
          label: p.label,
          description: p.description,
          minutes: p.minutes,
          priceCents: Math.round(p.priceNzd * 100),
          clinicianRole: p.clinicianRole,
          sortOrder: i,
        })),
      )
      .run();

    tx.insert(t.slots).values(seedSlots).run();

    // Patients: the demo account holder, their child, and the clinician's queue.
    const allAppts = [
      ...seedAppointments,
      ...clinicianQueue.filter((q) => !seedAppointments.some((a) => a.id === q.id)),
    ];
    const names = new Map<string, string>();
    allAppts.forEach((a) => names.set(a.patientId, a.patientName));
    names.set(currentPatient.id, currentPatient.name);
    currentPatient.dependants.forEach((d) => names.set(d.id, d.name));

    tx.insert(t.patients)
      .values(
        [...names].map(([id, name]) => ({
          id,
          name,
          email: patientDetails[id]?.email ?? null,
          dateOfBirth: patientDetails[id]?.dob ?? null,
          enrolledGp: patientDetails[id]?.gp ?? null,
          guardianId: currentPatient.dependants.some((d) => d.id === id) ? currentPatient.id : null,
          aiConsent: id === currentPatient.id,
        })),
      )
      .run();

    // Appointments. The queue's copy wins (e.g. apt-1042 is already waiting).
    const queueById = new Map(clinicianQueue.map((q) => [q.id, q]));
    tx.insert(t.appointments)
      .values(
        allAppts.map((a) => {
          const q = queueById.get(a.id);
          const waiting = q?.status === "waiting";
          return {
            id: a.id,
            patientId: a.patientId,
            clinicianId: a.clinicianId,
            priceOptionId: a.priceOptionId,
            start: a.start,
            mode: a.mode,
            status: q?.status ?? a.status,
            reason: a.reason,
            aiConsent: a.aiConsent,
            gpShareConsent: a.gpShareConsent,
            language: a.language,
            interpreter: a.interpreter,
            priceCents: Math.round((seedPrices.find((p) => p.id === a.priceOptionId)?.priceNzd ?? 0) * 100),
            bookedById: currentPatient.dependants.some((d) => d.id === a.patientId) ? currentPatient.id : a.patientId,
            waitingSince: waiting
              ? new Date(new Date(a.start).getTime() - (q?.waitingMinutes ?? 0) * 60_000).toISOString()
              : null,
          };
        }),
      )
      .run();

    tx.insert(t.intakes)
      .values(
        Object.values(seedIntakes).map((i) => ({
          appointmentId: i.appointmentId,
          forWhom: i.forWhom,
          symptoms: i.symptoms,
          duration: i.duration,
          medications: i.medications,
          allergies: i.allergies,
          pregnant: i.pregnant,
          aiDraftSummary: i.aiDraftSummary ?? null,
        })),
      )
      .run();

    tx.insert(t.visitSummaries)
      .values(
        Object.values(seedSummaries).map((s) => ({
          appointmentId: s.appointmentId,
          plainEnglish: s.plainEnglish,
          nextSteps: s.nextSteps,
          prescription: s.prescription ?? null,
          sentToGp: s.sentToGp ?? null,
          approvedByClinician: s.approvedByClinician,
          approvedAt: s.approvedByClinician ? s.date : null,
          sentAt: s.approvedByClinician ? s.date : null,
        })),
      )
      .run();
  });
}

export const MIGRATIONS_FOLDER = path.join(process.cwd(), "drizzle");

/** Clear every table (children first). Keeps the file, so it works while the server has it open. */
export function clearAll(db: Db) {
  db.transaction((tx) => {
    for (const table of [
      t.auditLog,
      t.visitSummaries,
      t.intakes,
      t.slots,
      t.appointments,
      t.patients,
      t.priceOptions,
      t.clinicians,
    ]) {
      tx.delete(table).run();
    }
  });
}

/**
 * Bring the database up to date and make sure it has data.
 * Returns what happened, for the setup script to print.
 */
export function prepareDatabase(db: Db, { reset = false } = {}) {
  migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  if (reset) clearAll(db);
  const existing = db.select({ id: t.clinicians.id }).from(t.clinicians).limit(1).all();
  if (existing.length) return { seeded: false, cleared: reset };
  seed(db);
  return { seeded: true, cleared: reset };
}

export const seedCounts = {
  clinicians: seedClinicians.length,
  slots: seedSlots.length,
  prices: seedPrices.length,
};
