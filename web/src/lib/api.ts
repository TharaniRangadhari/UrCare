// Data access layer. Pages only talk to these functions, which read from the
// SQLite database (see src/db). Shapes match src/lib/types.ts.
//
// Shared lists (clinicians, slots, prices, queue) are cached with "use cache"
// and tagged; the booking action calls updateTag("slots" / "queue") so new
// bookings show straight away. Per-patient reads are not cached.

import "server-only";
import { cacheTag } from "next/cache";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, or } from "drizzle-orm";
import { db } from "@/db";
import * as t from "@/db/schema";
import { DEMO_NOW } from "./demo-clock";
import { EMAIL_COOKIE } from "./session-cookie";
import type {
  Appointment,
  Clinician,
  IntakeRecord,
  PriceOption,
  Slot,
  VisitSummary,
} from "./types";

// Until real sign-in links clinician accounts, the portal shows this clinician.
export const DEMO_CLINICIAN_ID = "dr-aroha-ngata";

const nowIso = () => DEMO_NOW.toISOString();

function ageOn(dob: string | null, on = DEMO_NOW) {
  if (!dob) return 0;
  const d = new Date(dob);
  let age = on.getFullYear() - d.getFullYear();
  const m = on.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && on.getDate() < d.getDate())) age--;
  return age;
}

// ---------- Clinicians, prices, slots ----------

function openSlotsQuery(clinicianId?: string) {
  return db
    .select()
    .from(t.slots)
    .where(
      and(
        isNull(t.slots.appointmentId),
        gte(t.slots.start, nowIso()),
        clinicianId ? eq(t.slots.clinicianId, clinicianId) : undefined,
      ),
    )
    .orderBy(asc(t.slots.start));
}

function toClinician(row: typeof t.clinicians.$inferSelect, nextAvailable: string | undefined): Clinician {
  return {
    id: row.id,
    name: row.name,
    role: row.role,
    council: row.council,
    registrationNumber: row.registrationNumber,
    registrationStatus: row.registrationStatus,
    languages: row.languages,
    specialties: row.specialties,
    interests: row.interests,
    location: { suburb: row.suburb, city: row.city, region: row.region },
    bio: row.bio,
    rating: row.rating,
    reviews: row.reviews,
    nextAvailable: nextAvailable ?? "",
    modes: row.modes,
  };
}

export async function getClinicians(): Promise<Clinician[]> {
  "use cache";
  cacheTag("slots");
  const rows = db.select().from(t.clinicians).all();
  const next = new Map<string, string>();
  for (const s of openSlotsQuery().all()) if (!next.has(s.clinicianId)) next.set(s.clinicianId, s.start);
  return rows.map((r) => toClinician(r, next.get(r.id)));
}

export async function getClinician(id: string): Promise<Clinician | null> {
  "use cache";
  cacheTag("slots");
  const row = db.select().from(t.clinicians).where(eq(t.clinicians.id, id)).get();
  if (!row) return null;
  return toClinician(row, openSlotsQuery(id).limit(1).get()?.start);
}

export async function getPriceOptions(): Promise<PriceOption[]> {
  "use cache";
  cacheTag("prices");
  return db
    .select()
    .from(t.priceOptions)
    .orderBy(asc(t.priceOptions.sortOrder))
    .all()
    .map((p) => ({
      id: p.id,
      label: p.label,
      description: p.description,
      minutes: p.minutes,
      priceNzd: p.priceCents / 100,
      clinicianRole: p.clinicianRole,
    }));
}

/** Open (unbooked, future) slots, soonest first. */
export async function getSlots(clinicianId?: string): Promise<Slot[]> {
  "use cache";
  cacheTag("slots");
  return openSlotsQuery(clinicianId)
    .all()
    .map((s) => ({ id: s.id, clinicianId: s.clinicianId, start: s.start, mode: s.mode }));
}

// ---------- Patients and appointments ----------

/** Email of the signed-in patient (demo cookie), or null. */
export async function getSignedInEmail(): Promise<string | null> {
  const value = (await cookies()).get(EMAIL_COOKIE)?.value;
  return value ? decodeURIComponent(value).toLowerCase() : null;
}

/** The adult account for an email, with their children / people they care for. */
export async function getPatientByEmail(email: string) {
  const p = db
    .select()
    .from(t.patients)
    .where(and(eq(t.patients.email, email.toLowerCase()), isNull(t.patients.guardianId)))
    .get();
  if (!p) return null;
  const kids = db.select().from(t.patients).where(eq(t.patients.guardianId, p.id)).all();
  return {
    id: p.id,
    name: p.name,
    email: p.email ?? "",
    phone: p.phone ?? "",
    enrolledGp: p.enrolledGp ?? "Not enrolled",
    consents: { aiConsent: p.aiConsent, gpShareConsent: p.gpShareConsent, smsReminders: p.smsReminders },
    dependants: kids.map((k) => ({ id: k.id, name: k.name, age: ageOn(k.dateOfBirth) })),
  };
}

const appointmentSelect = {
  a: t.appointments,
  patientName: t.patients.name,
};

function toAppointment(r: {
  a: typeof t.appointments.$inferSelect;
  patientName: string;
  summarySentAt?: string | null;
}): Appointment {
  const a = r.a;
  return {
    id: a.id,
    patientId: a.patientId,
    patientName: r.patientName,
    clinicianId: a.clinicianId,
    priceOptionId: a.priceOptionId,
    start: a.start,
    mode: a.mode,
    status: a.status,
    reason: a.reason,
    aiConsent: a.aiConsent,
    gpShareConsent: a.gpShareConsent,
    language: a.language,
    interpreter: a.interpreter,
    priceNzd: a.priceCents == null ? undefined : a.priceCents / 100,
    summaryReady: !!r.summarySentAt,
  };
}

/** Appointments for a patient, their children, and anything they booked. */
export async function getAppointmentsFor(patientId: string): Promise<Appointment[]> {
  return db
    .select({ ...appointmentSelect, summarySentAt: t.visitSummaries.sentAt })
    .from(t.appointments)
    .innerJoin(t.patients, eq(t.appointments.patientId, t.patients.id))
    .leftJoin(t.visitSummaries, eq(t.visitSummaries.appointmentId, t.appointments.id))
    .where(
      or(
        eq(t.patients.id, patientId),
        eq(t.patients.guardianId, patientId),
        eq(t.appointments.bookedById, patientId),
      ),
    )
    .orderBy(asc(t.appointments.start))
    .all()
    .map(toAppointment);
}

/** True if the appointment belongs to this account (them or someone they look after). */
export async function canViewAppointment(patientId: string, appointmentId: string) {
  return (await getAppointmentsFor(patientId)).some((a) => a.id === appointmentId);
}

export async function getAppointment(id: string): Promise<Appointment | null> {
  const r = db
    .select(appointmentSelect)
    .from(t.appointments)
    .innerJoin(t.patients, eq(t.appointments.patientId, t.patients.id))
    .where(eq(t.appointments.id, id))
    .get();
  return r ? toAppointment(r) : null;
}

export async function getVisitSummary(appointmentId: string): Promise<VisitSummary | null> {
  const r = db
    .select({ s: t.visitSummaries, clinicianId: t.appointments.clinicianId, date: t.appointments.start })
    .from(t.visitSummaries)
    .innerJoin(t.appointments, eq(t.visitSummaries.appointmentId, t.appointments.id))
    // Patients only see a summary once the clinician has approved and sent it.
    .where(and(eq(t.visitSummaries.appointmentId, appointmentId), isNotNull(t.visitSummaries.sentAt)))
    .get();
  if (!r) return null;
  return {
    appointmentId: r.s.appointmentId,
    clinicianId: r.clinicianId,
    date: r.date,
    plainEnglish: r.s.plainEnglish,
    nextSteps: r.s.nextSteps,
    prescription: r.s.prescription ?? undefined,
    sentToGp: r.s.sentToGp ?? undefined,
    approvedByClinician: r.s.approvedByClinician,
  };
}

// ---------- Clinician portal ----------

/** Today's open appointments for the signed-in clinician. */
export async function getClinicianQueue(): Promise<(Appointment & { waitingMinutes?: number })[]> {
  "use cache";
  cacheTag("queue");
  return db
    .select(appointmentSelect)
    .from(t.appointments)
    .innerJoin(t.patients, eq(t.appointments.patientId, t.patients.id))
    .where(
      and(
        eq(t.appointments.clinicianId, DEMO_CLINICIAN_ID),
        inArray(t.appointments.status, ["upcoming", "waiting", "in-progress"]),
      ),
    )
    .orderBy(asc(t.appointments.start))
    .all()
    .map((r) => ({
      ...toAppointment(r),
      waitingMinutes: r.a.waitingSince
        ? Math.max(1, Math.round((Date.parse(r.a.start) - Date.parse(r.a.waitingSince)) / 60_000))
        : undefined,
    }));
}

export async function getIntake(appointmentId: string): Promise<IntakeRecord | null> {
  const r = db
    .select({ i: t.intakes, p: t.patients })
    .from(t.intakes)
    .innerJoin(t.appointments, eq(t.intakes.appointmentId, t.appointments.id))
    .innerJoin(t.patients, eq(t.appointments.patientId, t.patients.id))
    .where(eq(t.intakes.appointmentId, appointmentId))
    .get();
  if (!r) return null;
  return {
    appointmentId: r.i.appointmentId,
    patientName: r.p.name,
    age: ageOn(r.p.dateOfBirth),
    forWhom: r.i.forWhom,
    symptoms: r.i.symptoms,
    duration: r.i.duration,
    medications: r.i.medications,
    allergies: r.i.allergies,
    pregnant: r.i.pregnant,
    aiDraftSummary: r.i.aiDraftSummary ?? undefined,
    enrolledGp: r.p.enrolledGp ?? undefined,
  };
}

// ---------- Audit log ----------

/** Most recent audit entries, newest first. Always read live (never cached). */
export async function getAuditLog(limit = 200) {
  await connection();
  return db
    .select()
    .from(t.auditLog)
    .orderBy(desc(t.auditLog.id))
    .limit(limit)
    .all();
}
