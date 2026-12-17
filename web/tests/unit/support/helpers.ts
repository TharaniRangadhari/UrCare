import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import * as t from "@/db/schema";
import type { BookingInput } from "@/lib/booking";

/** Pretend this email is signed in (sets the demo cookie the server reads). */
export function signInAs(email: string | null) {
  globalThis.__testEmail = email;
}

/** A free slot for a clinician, at or after the given ISO time. */
export function freeSlot(clinicianId: string, after = "2026-12-03T00:00:00.000Z") {
  const slot = db
    .select()
    .from(t.slots)
    .where(and(eq(t.slots.clinicianId, clinicianId), isNull(t.slots.appointmentId)))
    .all()
    .filter((s) => s.start >= after)
    .sort((a, b) => a.start.localeCompare(b.start))[0];
  if (!slot) throw new Error(`No free slot for ${clinicianId}`);
  return slot;
}

/** A valid booking for a GP standard consult; override any field. */
export function bookingInput(overrides: Partial<BookingInput> = {}): BookingInput {
  const clinicianId = overrides.clinicianId ?? "dr-sione-taufa";
  return {
    forWhom: "self",
    patientName: "",
    patientDob: "",
    symptoms: "Sore ear and blocked feeling since the weekend",
    duration: "1 to 3 days",
    medications: "",
    allergies: "",
    redFlags: [],
    pregnant: "no",
    priceOptionId: "standard",
    clinicianId,
    slotId: overrides.slotId ?? freeSlot(clinicianId).id,
    name: "Test Person",
    email: "test.person@example.test",
    phone: "021 000 0000",
    language: "English",
    interpreter: false,
    gp: "",
    notEnrolled: true,
    pharmacy: "",
    aiConsent: false,
    gpShare: false,
    agreeTerms: true,
    ...overrides,
  };
}

export function auditActions(entityId?: string) {
  return db
    .select()
    .from(t.auditLog)
    .all()
    .filter((a) => !entityId || a.entityId === entityId)
    .map((a) => a.action);
}

export function appointment(id: string) {
  return db.select().from(t.appointments).where(eq(t.appointments.id, id)).get();
}

export function slotHolding(appointmentId: string) {
  return db.select().from(t.slots).where(eq(t.slots.appointmentId, appointmentId)).all();
}
