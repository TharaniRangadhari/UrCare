// Server-side booking. Everything the browser sends is re-checked here:
// red-flag triage, age limits, price/clinician match, and that the slot is
// still free. The slot is claimed inside a transaction so two people can never
// book the same time (test case DC-08).

import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import * as t from "@/db/schema";
import { audit } from "./audit";
import { DEMO_NOW } from "./demo-clock";
import { redFlagQuestions, runTriage, type TriageOutcome } from "./triage";

export interface BookingInput {
  forWhom: "self" | "child" | "other";
  patientName: string; // child or cared-for person (ignored for "self")
  patientDob: string; // YYYY-MM-DD (child or cared-for person)
  symptoms: string;
  duration: string;
  medications: string;
  allergies: string;
  redFlags: string[];
  pregnant: "yes" | "no" | "na" | null;
  priceOptionId: string;
  clinicianId: string;
  slotId: string;
  name: string; // the adult booking
  email: string;
  phone: string;
  language: string;
  interpreter: boolean;
  gp: string;
  notEnrolled: boolean;
  pharmacy: string;
  aiConsent: boolean;
  gpShare: boolean;
  agreeTerms: boolean;
}

export type BookingResult =
  | {
      ok: true;
      appointmentId: string;
      reference: string;
      start: string;
      mode: "video" | "phone";
      clinicianName: string;
      priceLabel: string;
      priceNzd: number;
    }
  | { ok: false; error: string; step: number; slotTaken?: boolean }
  | { ok: false; stop: Extract<TriageOutcome, { stop: true }> };

const str = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const fail = (error: string, step: number, slotTaken = false): BookingResult => ({
  ok: false,
  error,
  step,
  slotTaken,
});

function ageInMonths(dob: string) {
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return undefined;
  return (
    (DEMO_NOW.getFullYear() - d.getFullYear()) * 12 +
    (DEMO_NOW.getMonth() - d.getMonth()) -
    (DEMO_NOW.getDate() < d.getDate() ? 1 : 0)
  );
}

class SlotTaken extends Error {}

export function createBooking(raw: BookingInput): BookingResult {
  // ---- Normalise untrusted input ----
  const forWhom = (["self", "child", "other"] as const).find((v) => v === raw?.forWhom);
  const input = {
    patientName: str(raw.patientName, 100),
    patientDob: str(raw.patientDob, 10),
    symptoms: str(raw.symptoms, 2000),
    duration: str(raw.duration, 50),
    medications: str(raw.medications, 500),
    allergies: str(raw.allergies, 300),
    redFlags: Array.isArray(raw.redFlags)
      ? raw.redFlags.filter((f): f is string => redFlagQuestions.some((q) => q.id === f))
      : [],
    pregnant: raw.pregnant === "yes",
    priceOptionId: str(raw.priceOptionId, 50),
    clinicianId: str(raw.clinicianId, 100),
    slotId: str(raw.slotId, 150),
    name: str(raw.name, 100),
    email: str(raw.email, 200).toLowerCase(),
    phone: str(raw.phone, 30),
    language: str(raw.language, 50) || "English",
    interpreter: raw.interpreter === true,
    gp: raw.notEnrolled === true ? "" : str(raw.gp, 150),
    pharmacy: str(raw.pharmacy, 150),
    aiConsent: raw.aiConsent === true,
    gpShare: raw.gpShare === true && raw.notEnrolled !== true,
  };

  // ---- Step 1: who ----
  if (!forWhom) return fail("Choose who the consult is for.", 0);
  let ageMonths: number | undefined;
  if (forWhom !== "self") {
    if (!input.patientName) return fail("Enter the patient's full name.", 0);
    ageMonths = ageInMonths(input.patientDob);
    if (ageMonths === undefined || ageMonths < 0) return fail("Enter a valid date of birth.", 0);
    if (forWhom === "child" && ageMonths >= 14 * 12)
      return fail("Child consults are for ages 6 months to 13 years.", 0);
  }

  // ---- Step 2: symptoms + safety triage (the rules run here, not just in the browser) ----
  if (input.symptoms.length < 5) return fail("Tell us a little about what's going on.", 1);
  if (!input.duration) return fail("Choose how long this has been going on.", 1);
  const triage = runTriage({
    symptoms: input.symptoms,
    ageMonths: forWhom === "child" ? ageMonths : undefined,
    pregnant: input.pregnant,
    checked: input.redFlags,
  });
  if (triage.stop) return { ok: false, stop: triage };

  // ---- Step 3: price, clinician, slot ----
  const price = db.select().from(t.priceOptions).where(eq(t.priceOptions.id, input.priceOptionId)).get();
  if (!price) return fail("Choose a consult type.", 2);
  if ((forWhom === "child") !== (price.id === "child"))
    return fail("That consult type doesn't match who it's for.", 2);

  const clinician = db.select().from(t.clinicians).where(eq(t.clinicians.id, input.clinicianId)).get();
  if (!clinician) return fail("Choose a clinician.", 2);
  if (price.clinicianRole !== "Any" && price.clinicianRole !== clinician.role)
    return fail(`A ${price.label.toLowerCase()} is with a ${price.clinicianRole}. Choose another clinician.`, 2);

  const slot = db.select().from(t.slots).where(eq(t.slots.id, input.slotId)).get();
  if (!slot || slot.clinicianId !== clinician.id) return fail("Choose a time.", 2);
  if (slot.start < DEMO_NOW.toISOString()) return fail("That time has passed. Choose another.", 2, true);
  if (slot.appointmentId) return fail("Sorry, that time was just booked. Please choose another.", 2, true);

  // ---- Step 4: details ----
  if (!input.name) return fail("Enter your full name.", 3);
  if (!/^\S+@\S+\.\S+$/.test(input.email)) return fail("Enter a valid email address.", 3);
  if (input.phone.replace(/\D/g, "").length < 8) return fail("Enter a mobile number.", 3);
  if (typeof raw.aiConsent !== "boolean") return fail("Tell us whether you agree to AI-drafted notes.", 3);

  // ---- Step 5: terms ----
  if (raw.agreeTerms !== true) return fail("Agree to the terms to continue.", 4);

  // ---- Save ----
  const appointmentId = `apt-${randomUUID().slice(0, 8)}`;
  try {
    db.transaction((tx) => {
      // Claim the slot first. Only succeeds if nobody else has it.
      const claim = tx
        .update(t.slots)
        .set({ appointmentId })
        .where(and(eq(t.slots.id, slot.id), isNull(t.slots.appointmentId)))
        .run();
      if (claim.changes !== 1) throw new SlotTaken();

      // The adult booking: find by email, or create.
      let booker = tx
        .select()
        .from(t.patients)
        .where(and(eq(t.patients.email, input.email), isNull(t.patients.guardianId)))
        .get();
      if (!booker) {
        booker = tx
          .insert(t.patients)
          .values({
            id: `pt-${randomUUID().slice(0, 8)}`,
            name: input.name,
            email: input.email,
            phone: input.phone,
            enrolledGp: forWhom === "self" ? input.gp || null : null,
            aiConsent: input.aiConsent,
            gpShareConsent: input.gpShare,
          })
          .returning()
          .get();
      } else {
        tx.update(t.patients)
          .set({
            phone: input.phone,
            ...(forWhom === "self" && input.gp ? { enrolledGp: input.gp } : {}),
            ...(forWhom === "self" ? { aiConsent: input.aiConsent, gpShareConsent: input.gpShare } : {}),
          })
          .where(eq(t.patients.id, booker.id))
          .run();
      }

      // The patient: the booker, or a child / cared-for person linked to them.
      let patientId = booker.id;
      if (forWhom !== "self") {
        const existing = tx
          .select()
          .from(t.patients)
          .where(
            and(
              eq(t.patients.guardianId, booker.id),
              sql`lower(${t.patients.name}) = ${input.patientName.toLowerCase()}`,
            ),
          )
          .get();
        patientId =
          existing?.id ??
          tx
            .insert(t.patients)
            .values({
              id: `pt-${randomUUID().slice(0, 8)}`,
              name: input.patientName,
              dateOfBirth: input.patientDob,
              enrolledGp: input.gp || null,
              guardianId: booker.id,
            })
            .returning({ id: t.patients.id })
            .get().id;
      }

      tx.insert(t.appointments)
        .values({
          id: appointmentId,
          patientId,
          clinicianId: clinician.id,
          priceOptionId: price.id,
          start: slot.start,
          mode: slot.mode,
          status: "upcoming",
          reason: input.symptoms.split(/\r?\n/)[0].slice(0, 120),
          aiConsent: input.aiConsent,
          gpShareConsent: input.gpShare,
          language: input.language,
          interpreter: input.interpreter,
          priceCents: price.priceCents,
          pharmacy: input.pharmacy || null,
          bookedById: booker.id,
          createdAt: new Date().toISOString(),
        })
        .run();

      tx.insert(t.intakes)
        .values({
          appointmentId,
          forWhom,
          symptoms: input.symptoms,
          duration: input.duration,
          medications: input.medications || "None given",
          allergies: input.allergies || "None given",
          pregnant: input.pregnant,
        })
        .run();

      audit(
        {
          actorType: "patient",
          actorId: booker.id,
          action: "appointment.created",
          entityType: "appointment",
          entityId: appointmentId,
          detail: `${price.label} with ${clinician.name}${forWhom === "self" ? "" : ` for ${forWhom}`}`,
        },
        tx,
      );
    });
  } catch (e) {
    if (e instanceof SlotTaken) return fail("Sorry, that time was just booked. Please choose another.", 2, true);
    throw e;
  }

  return {
    ok: true,
    appointmentId,
    reference: `UC-${appointmentId.slice(4).toUpperCase()}`,
    start: slot.start,
    mode: slot.mode,
    clinicianName: clinician.name,
    priceLabel: price.label,
    priceNzd: price.priceCents / 100,
  };
}
