// Clinician-side changes: notes, visit summaries (approve before send), completing a consult.
// The server enforces the rules, not just the screen: an unapproved summary can
// never be sent (test case DC-16), and editing an approved summary un-approves it.
//
// Prototype: the clinician is fixed (DEMO_CLINICIAN_ID). Real sign-in must check
// the clinician's identity and MFA on the server before any of these run.

import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import * as t from "@/db/schema";
import { DEMO_CLINICIAN_ID } from "./api";
import { audit } from "./audit";

export type ActionResult = { ok: true; at?: string } | { ok: false; error: string };

export interface ClinicalRecord {
  notes: string;
  notesUpdatedAt: string | null;
  summary: {
    plainEnglish: string;
    nextSteps: string[];
    approved: boolean;
    approvedAt: string | null;
    sentAt: string | null;
  } | null;
  status: string;
}

function ownAppointment(id: string) {
  const appt = db.select().from(t.appointments).where(eq(t.appointments.id, String(id))).get();
  if (!appt || appt.clinicianId !== DEMO_CLINICIAN_ID) return null;
  return appt;
}

const actor = { actorType: "clinician" as const, actorId: DEMO_CLINICIAN_ID };

export function getClinicalRecord(appointmentId: string): ClinicalRecord | null {
  const appt = ownAppointment(appointmentId);
  if (!appt) return null;
  const s = db.select().from(t.visitSummaries).where(eq(t.visitSummaries.appointmentId, appt.id)).get();
  return {
    notes: appt.clinicalNotes ?? "",
    notesUpdatedAt: appt.notesUpdatedAt,
    status: appt.status,
    summary: s
      ? {
          plainEnglish: s.plainEnglish,
          nextSteps: s.nextSteps,
          approved: s.approvedByClinician,
          approvedAt: s.approvedAt,
          sentAt: s.sentAt,
        }
      : null,
  };
}

export function logRecordViewed(appointmentId: string) {
  audit({ ...actor, action: "intake.viewed", entityType: "intake", entityId: appointmentId });
}

export function saveNotes(appointmentId: string, notes: string): ActionResult {
  const appt = ownAppointment(appointmentId);
  if (!appt) return { ok: false, error: "Appointment not found." };
  const at = new Date().toISOString();
  db.transaction((tx) => {
    tx.update(t.appointments)
      .set({ clinicalNotes: String(notes).slice(0, 20_000), notesUpdatedAt: at })
      .where(eq(t.appointments.id, appt.id))
      .run();
    audit({ ...actor, action: "notes.saved", entityType: "appointment", entityId: appt.id }, tx);
  });
  return { ok: true, at };
}

function cleanSummary(plainEnglish: string, nextSteps: string[]) {
  return {
    plainEnglish: String(plainEnglish).trim().slice(0, 5000),
    nextSteps: (Array.isArray(nextSteps) ? nextSteps : [])
      .map((s) => String(s).trim())
      .filter(Boolean)
      .slice(0, 12),
  };
}

/** Save the summary as a draft. Always clears any previous approval. */
export function saveSummaryDraft(appointmentId: string, plainEnglish: string, nextSteps: string[]): ActionResult {
  const appt = ownAppointment(appointmentId);
  if (!appt) return { ok: false, error: "Appointment not found." };
  const existing = db.select().from(t.visitSummaries).where(eq(t.visitSummaries.appointmentId, appt.id)).get();
  if (existing?.sentAt) return { ok: false, error: "This summary has already been sent and can't be changed." };
  const body = cleanSummary(plainEnglish, nextSteps);
  const at = new Date().toISOString();
  db.transaction((tx) => {
    tx.insert(t.visitSummaries)
      .values({ appointmentId: appt.id, ...body, approvedByClinician: false, approvedAt: null, updatedAt: at })
      .onConflictDoUpdate({
        target: t.visitSummaries.appointmentId,
        set: { ...body, approvedByClinician: false, approvedAt: null, updatedAt: at },
      })
      .run();
    audit({ ...actor, action: "summary.draft_saved", entityType: "visit_summary", entityId: appt.id }, tx);
  });
  return { ok: true, at };
}

/** Save the text exactly as reviewed and mark it approved. */
export function approveSummary(appointmentId: string, plainEnglish: string, nextSteps: string[]): ActionResult {
  const appt = ownAppointment(appointmentId);
  if (!appt) return { ok: false, error: "Appointment not found." };
  const body = cleanSummary(plainEnglish, nextSteps);
  if (body.plainEnglish.length < 20) return { ok: false, error: "Write the summary before approving it." };
  if (/\[clinician:/i.test(body.plainEnglish))
    return { ok: false, error: "Replace the [Clinician: …] placeholder before approving." };
  const existing = db.select().from(t.visitSummaries).where(eq(t.visitSummaries.appointmentId, appt.id)).get();
  if (existing?.sentAt) return { ok: false, error: "This summary has already been sent." };
  const at = new Date().toISOString();
  db.transaction((tx) => {
    tx.insert(t.visitSummaries)
      .values({ appointmentId: appt.id, ...body, approvedByClinician: true, approvedAt: at, updatedAt: at })
      .onConflictDoUpdate({
        target: t.visitSummaries.appointmentId,
        set: { ...body, approvedByClinician: true, approvedAt: at, updatedAt: at },
      })
      .run();
    audit({ ...actor, action: "summary.approved", entityType: "visit_summary", entityId: appt.id }, tx);
  });
  return { ok: true, at };
}

/** Release the summary to the patient. Refuses unless it has been approved. */
export function sendSummary(appointmentId: string): ActionResult {
  const appt = ownAppointment(appointmentId);
  if (!appt) return { ok: false, error: "Appointment not found." };
  const s = db.select().from(t.visitSummaries).where(eq(t.visitSummaries.appointmentId, appt.id)).get();
  if (!s) return { ok: false, error: "Write and approve the summary first." };
  if (s.sentAt) return { ok: false, error: "This summary has already been sent." };
  if (!s.approvedByClinician) {
    audit({ ...actor, action: "summary.send_blocked_unapproved", entityType: "visit_summary", entityId: appt.id });
    return { ok: false, error: "Approve the summary before sending it." };
  }
  const at = new Date().toISOString();
  db.transaction((tx) => {
    tx.update(t.visitSummaries).set({ sentAt: at }).where(eq(t.visitSummaries.appointmentId, appt.id)).run();
    audit({ ...actor, action: "summary.sent", entityType: "visit_summary", entityId: appt.id }, tx);
  });
  return { ok: true, at };
}

export function completeConsult(appointmentId: string): ActionResult {
  const appt = ownAppointment(appointmentId);
  if (!appt) return { ok: false, error: "Appointment not found." };
  if (appt.status === "cancelled") return { ok: false, error: "This appointment was cancelled." };
  if (appt.status === "completed") return { ok: true };
  const at = new Date().toISOString();
  db.transaction((tx) => {
    tx.update(t.appointments).set({ status: "completed", completedAt: at }).where(eq(t.appointments.id, appt.id)).run();
    audit({ ...actor, action: "appointment.completed", entityType: "appointment", entityId: appt.id }, tx);
  });
  return { ok: true, at };
}
