import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { db } from "@/db";
import * as t from "@/db/schema";
import { createBooking } from "@/lib/booking";
import { DEMO_NOW } from "@/lib/demo-clock";
import { cancelAppointment, rescheduleAppointment, updateConsents } from "@/lib/patient";
import { appointment, auditActions, bookingInput, freeSlot, signInAs, slotHolding } from "./support/helpers";

const WHETU = "whetu@example.test";

/** Book an afternoon consult for Whetū with Mei Chen (more than 1 hour away). */
function bookForWhetu() {
  const slot = freeSlot("np-mei-chen", "2026-12-03T00:00:00.000Z"); // 1 pm NZ or later
  const r = createBooking(
    bookingInput({ clinicianId: "np-mei-chen", slotId: slot.id, priceOptionId: "np", email: WHETU, name: "Whetū Tāne-Smith" }),
  );
  if (!r.ok) throw new Error("booking failed");
  return { id: r.appointmentId, slot };
}

describe("Cancel (src/lib/patient.ts)", () => {
  it("UT-PAT-01 the owner can cancel; the slot is freed and the change audited", async () => {
    const { id, slot } = bookForWhetu();
    signInAs(WHETU);
    expect(await cancelAppointment(id)).toEqual({ ok: true });
    expect(appointment(id)?.status).toBe("cancelled");
    expect(db.select().from(t.slots).where(eq(t.slots.id, slot.id)).get()?.appointmentId).toBeNull();
    expect(auditActions(id)).toContain("appointment.cancelled");
  });

  it("UT-PAT-02 (DC-17) someone else can't cancel it, and the attempt is audited", async () => {
    const { id } = bookForWhetu();
    createBooking(bookingInput({ email: "intruder@example.test" })); // give the intruder an account
    signInAs("intruder@example.test");
    expect(await cancelAppointment(id)).toMatchObject({ ok: false });
    expect(appointment(id)?.status).toBe("upcoming");
    expect(auditActions(id)).toContain("appointment.access_denied");
  });

  it("UT-PAT-03 signed-out users can't cancel", async () => {
    const { id } = bookForWhetu();
    signInAs(null);
    expect(await cancelAppointment(id)).toMatchObject({ ok: false });
  });

  it("UT-PAT-04 an appointment less than 1 hour away can't be changed online", async () => {
    signInAs(WHETU);
    // apt-1042 is at 9:30 am and the patient is already waiting; demo "now" is 8:00 am.
    expect(await cancelAppointment("apt-1042")).toMatchObject({ ok: false });
    // Add a free slot 30 minutes after the demo "now", book it, then try to cancel it.
    const start = new Date(DEMO_NOW.getTime() + 30 * 60_000).toISOString();
    db.insert(t.slots).values({ id: "test-soon", clinicianId: "dr-aroha-ngata", start, mode: "video" }).run();
    const r = createBooking(bookingInput({ clinicianId: "dr-aroha-ngata", slotId: "test-soon", email: WHETU }));
    expect(r.ok).toBe(true);
    const res = r.ok ? await cancelAppointment(r.appointmentId) : null;
    expect(res).toMatchObject({ ok: false, error: expect.stringMatching(/less than an hour/) });
  });

  it("UT-PAT-05 a completed consult can't be cancelled", async () => {
    signInAs(WHETU);
    expect(await cancelAppointment("apt-0981")).toMatchObject({ ok: false });
  });
});

describe("Reschedule (src/lib/patient.ts)", () => {
  it("UT-PAT-06 moves to the new time and frees the old one", async () => {
    const { id, slot: oldSlot } = bookForWhetu();
    const newSlot = freeSlot("np-mei-chen", "2026-12-03T03:00:00.000Z");
    signInAs(WHETU);
    expect(await rescheduleAppointment(id, newSlot.id)).toEqual({ ok: true });
    expect(appointment(id)?.start).toBe(newSlot.start);
    expect(slotHolding(id).map((s) => s.id)).toEqual([newSlot.id]);
    expect(db.select().from(t.slots).where(eq(t.slots.id, oldSlot.id)).get()?.appointmentId).toBeNull();
    expect(auditActions(id)).toContain("appointment.rescheduled");
  });

  it("UT-PAT-07 a taken time is refused and the original time is kept", async () => {
    const { id, slot: oldSlot } = bookForWhetu();
    const target = freeSlot("np-mei-chen", "2026-12-03T03:00:00.000Z");
    createBooking(bookingInput({ clinicianId: "np-mei-chen", slotId: target.id, priceOptionId: "np", email: "other@example.test" }));
    signInAs(WHETU);
    expect(await rescheduleAppointment(id, target.id)).toMatchObject({ ok: false });
    expect(slotHolding(id).map((s) => s.id)).toEqual([oldSlot.id]);
    expect(appointment(id)?.start).toBe(oldSlot.start);
  });

  it("UT-PAT-08 can't move to another clinician's time", async () => {
    const { id } = bookForWhetu();
    signInAs(WHETU);
    expect(await rescheduleAppointment(id, freeSlot("dr-sione-taufa").id)).toMatchObject({ ok: false });
  });

  it("UT-PAT-09 choosing the current time is refused politely", async () => {
    const { id, slot } = bookForWhetu();
    signInAs(WHETU);
    expect(await rescheduleAppointment(id, slot.id)).toMatchObject({ ok: false });
    expect(slotHolding(id).map((s) => s.id)).toEqual([slot.id]);
  });
});

describe("Consents (src/lib/patient.ts)", () => {
  it("UT-PAT-10 (DC-18) turning AI off saves it and applies to upcoming consults", async () => {
    signInAs(WHETU);
    expect(appointment("apt-1042")?.aiConsent).toBe(true);
    expect(await updateConsents({ aiConsent: false, gpShareConsent: true, smsReminders: true })).toEqual({ ok: true });
    expect(db.select().from(t.patients).where(eq(t.patients.id, "pt-001")).get()?.aiConsent).toBe(false);
    expect(appointment("apt-1042")?.aiConsent).toBe(false); // upcoming: updated
    expect(appointment("apt-0877")?.aiConsent).toBe(true); // past: left as it was
    expect(auditActions("pt-001")).toContain("consent.updated");
  });

  it("UT-PAT-11 turning GP sharing off applies to upcoming consults", async () => {
    signInAs(WHETU);
    await updateConsents({ aiConsent: true, gpShareConsent: false, smsReminders: true });
    expect(appointment("apt-1042")?.gpShareConsent).toBe(false);
  });

  it("UT-PAT-12 turning AI on does not switch it on for already-booked consults", async () => {
    signInAs(WHETU);
    await updateConsents({ aiConsent: false, gpShareConsent: true, smsReminders: true });
    await updateConsents({ aiConsent: true, gpShareConsent: true, smsReminders: true });
    expect(appointment("apt-1042")?.aiConsent).toBe(false);
  });

  it("UT-PAT-13 no account yet means preferences can't be saved", async () => {
    signInAs("brand.new@example.test");
    expect(await updateConsents({ aiConsent: true, gpShareConsent: true, smsReminders: true })).toMatchObject({ ok: false });
  });

  it("UT-PAT-14 saving unchanged preferences writes no audit entry", async () => {
    signInAs(WHETU);
    await updateConsents({ aiConsent: true, gpShareConsent: true, smsReminders: true });
    expect(auditActions("pt-001")).not.toContain("consent.updated");
  });
});
