// Patient-side changes: cancel, reschedule, consent preferences.
// Each one checks the signed-in account owns the appointment and writes an audit entry.

import "server-only";
import { and, eq, inArray, isNull, or } from "drizzle-orm";
import { db } from "@/db";
import * as t from "@/db/schema";
import { canViewAppointment, getPatientByEmail, getSignedInEmail } from "./api";
import { audit } from "./audit";
import { DEMO_NOW } from "./demo-clock";

export type ActionResult = { ok: true } | { ok: false; error: string };

const HOUR = 60 * 60 * 1000;

async function me() {
  const email = await getSignedInEmail();
  return email ? getPatientByEmail(email) : null;
}

/** Loads an appointment the signed-in account may change, or explains why not. */
async function ownedUpcoming(appointmentId: string) {
  const patient = await me();
  if (!patient) return { error: "Please sign in again." } as const;
  if (!(await canViewAppointment(patient.id, appointmentId))) {
    audit({
      actorType: "patient",
      actorId: patient.id,
      action: "appointment.access_denied",
      entityType: "appointment",
      entityId: appointmentId,
    });
    return { error: "We couldn't find that appointment." } as const;
  }
  const appt = db.select().from(t.appointments).where(eq(t.appointments.id, appointmentId)).get();
  if (!appt || appt.status !== "upcoming") return { error: "This appointment can no longer be changed." } as const;
  if (Date.parse(appt.start) - DEMO_NOW.getTime() < HOUR)
    return {
      error: "It's less than an hour until this appointment, so it can't be changed online. Please contact us.",
    } as const;
  return { patient, appt } as const;
}

export async function cancelAppointment(appointmentId: string): Promise<ActionResult> {
  const r = await ownedUpcoming(String(appointmentId));
  if ("error" in r) return { ok: false, error: r.error ?? "Unable to cancel." };
  const { patient, appt } = r;

  db.transaction((tx) => {
    tx.update(t.appointments)
      .set({ status: "cancelled", cancelledAt: new Date().toISOString() })
      .where(eq(t.appointments.id, appt.id))
      .run();
    // Free the time so someone else can book it.
    tx.update(t.slots).set({ appointmentId: null }).where(eq(t.slots.appointmentId, appt.id)).run();
    audit(
      { actorType: "patient", actorId: patient.id, action: "appointment.cancelled", entityType: "appointment", entityId: appt.id },
      tx,
    );
  });
  return { ok: true };
}

export async function rescheduleAppointment(appointmentId: string, slotId: string): Promise<ActionResult> {
  const r = await ownedUpcoming(String(appointmentId));
  if ("error" in r) return { ok: false, error: r.error ?? "Unable to reschedule." };
  const { patient, appt } = r;

  const slot = db.select().from(t.slots).where(eq(t.slots.id, String(slotId))).get();
  if (!slot || slot.clinicianId !== appt.clinicianId) return { ok: false, error: "Choose a new time." };
  if (slot.start < DEMO_NOW.toISOString()) return { ok: false, error: "That time has passed. Choose another." };

  if (slot.appointmentId === appt.id) return { ok: false, error: "That's already your appointment time." };

  try {
    db.transaction((tx) => {
      // Release the old time first: a slot's appointment_id is unique, so the
      // appointment can't hold two slots at once. If the new claim fails, the
      // thrown error rolls this back and the old time is kept.
      tx.update(t.slots).set({ appointmentId: null }).where(eq(t.slots.appointmentId, appt.id)).run();
      const claim = tx
        .update(t.slots)
        .set({ appointmentId: appt.id })
        .where(and(eq(t.slots.id, slot.id), isNull(t.slots.appointmentId)))
        .run();
      if (claim.changes !== 1) throw new SlotTaken();
      tx.update(t.appointments).set({ start: slot.start, mode: slot.mode }).where(eq(t.appointments.id, appt.id)).run();
      audit(
        {
          actorType: "patient",
          actorId: patient.id,
          action: "appointment.rescheduled",
          entityType: "appointment",
          entityId: appt.id,
          detail: `${appt.start} → ${slot.start}`,
        },
        tx,
      );
    });
  } catch (e) {
    if (e instanceof SlotTaken) return { ok: false, error: "Sorry, that time was just booked. Please choose another." };
    throw e;
  }
  return { ok: true };
}

class SlotTaken extends Error {}

export interface Consents {
  aiConsent: boolean;
  gpShareConsent: boolean;
  smsReminders: boolean;
}

export async function updateConsents(next: Consents): Promise<ActionResult> {
  const patient = await me();
  if (!patient) return { ok: false, error: "Book your first consult to set preferences." };
  const values: Consents = {
    aiConsent: next.aiConsent === true,
    gpShareConsent: next.gpShareConsent === true,
    smsReminders: next.smsReminders === true,
  };
  const before = db.select().from(t.patients).where(eq(t.patients.id, patient.id)).get();

  db.transaction((tx) => {
    tx.update(t.patients).set(values).where(eq(t.patients.id, patient.id)).run();

    // Turning a consent OFF also applies to appointments that haven't happened yet (DC-18).
    const upcomingIds = tx
      .select({ id: t.appointments.id })
      .from(t.appointments)
      .innerJoin(t.patients, eq(t.appointments.patientId, t.patients.id))
      .where(
        and(
          inArray(t.appointments.status, ["upcoming", "waiting"]),
          or(
            eq(t.patients.id, patient.id),
            eq(t.patients.guardianId, patient.id),
            eq(t.appointments.bookedById, patient.id),
          ),
        ),
      )
      .all()
      .map((a) => a.id);
    if (upcomingIds.length) {
      if (!values.aiConsent)
        tx.update(t.appointments).set({ aiConsent: false }).where(inArray(t.appointments.id, upcomingIds)).run();
      if (!values.gpShareConsent)
        tx.update(t.appointments).set({ gpShareConsent: false }).where(inArray(t.appointments.id, upcomingIds)).run();
    }

    const changed = (Object.keys(values) as (keyof Consents)[])
      .filter((k) => before && before[k] !== values[k])
      .map((k) => `${k}: ${values[k] ? "on" : "off"}`);
    if (changed.length)
      audit(
        {
          actorType: "patient",
          actorId: patient.id,
          action: "consent.updated",
          entityType: "patient",
          entityId: patient.id,
          detail: changed.join(", "),
        },
        tx,
      );
  });
  return { ok: true };
}
