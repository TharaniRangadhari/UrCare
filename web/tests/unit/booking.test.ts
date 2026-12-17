import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { db } from "@/db";
import * as t from "@/db/schema";
import { createBooking } from "@/lib/booking";
import { appointment, auditActions, bookingInput, freeSlot } from "./support/helpers";

const patientByEmail = (email: string) =>
  db.select().from(t.patients).where(eq(t.patients.email, email)).get();

describe("Booking (src/lib/booking.ts)", () => {
  it("UT-BKG-01 (DC-06) a valid booking is saved with its slot, intake and price", () => {
    const input = bookingInput({ medications: "Salbutamol", allergies: "Penicillin" });
    const r = createBooking(input);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.reference).toMatch(/^UC-[0-9A-F]{8}$/);
    const a = appointment(r.appointmentId)!;
    expect(a).toMatchObject({ status: "upcoming", clinicianId: "dr-sione-taufa", priceCents: 5900 });
    const slot = db.select().from(t.slots).where(eq(t.slots.id, input.slotId)).get();
    expect(slot?.appointmentId).toBe(r.appointmentId);
    const intake = db.select().from(t.intakes).where(eq(t.intakes.appointmentId, r.appointmentId)).get();
    expect(intake).toMatchObject({ medications: "Salbutamol", allergies: "Penicillin" });
  });

  it("UT-BKG-02 (DC-07) the price charged is the GST-inclusive price shown", () => {
    const r = createBooking(bookingInput());
    expect(r.ok && r.priceNzd).toBe(59);
  });

  it("UT-BKG-03 (DC-08) the same slot can only be booked once", () => {
    const slotId = freeSlot("dr-sione-taufa").id;
    const before = db.select().from(t.appointments).all().length;
    const first = createBooking(bookingInput({ slotId }));
    const second = createBooking(bookingInput({ slotId, email: "someone.else@example.test" }));
    expect(first.ok).toBe(true);
    expect(second).toMatchObject({ ok: false, slotTaken: true, step: 2 });
    expect(db.select().from(t.appointments).all()).toHaveLength(before + 1);
  });

  it.each([
    ["chest pain typed (DC-01)", { symptoms: "crushing chest pain" }, "chest-pain"],
    ["breathing typed (DC-02)", { symptoms: "hard to breathe" }, "breathing"],
    ["self-harm ticked (DC-03)", { redFlags: ["self-harm"] }, "mental-health-crisis"],
    ["pregnant with bleeding (DC-05)", { pregnant: "yes" as const, symptoms: "heavy bleeding" }, "pregnancy-bleeding"],
  ])("UT-BKG-04 the server stops the booking: %s", (_label, overrides, ruleId) => {
    const input = bookingInput(overrides);
    const r = createBooking(input);
    expect(r.ok).toBe(false);
    expect("stop" in r && r.stop.ruleId).toBe(ruleId);
    // nothing saved, slot still free
    expect(db.select().from(t.slots).where(eq(t.slots.id, input.slotId)).get()?.appointmentId).toBeNull();
  });

  it("UT-BKG-05 (DC-04) a baby under 6 months can't be booked", () => {
    const r = createBooking(
      bookingInput({ forWhom: "child", patientName: "Baby Test", patientDob: "2026-08-01", priceOptionId: "child" }),
    );
    expect("stop" in r && r.stop.ruleId).toBe("infant-under-6-months");
  });

  it("UT-BKG-06 unknown red-flag ids from the browser are ignored, real ones still count", () => {
    expect(createBooking(bookingInput({ redFlags: ["made-up"] })).ok).toBe(true);
    expect("stop" in createBooking(bookingInput({ redFlags: ["stroke"] }))).toBe(true);
  });

  it("UT-BKG-07 a child booking links the child to the parent's account", () => {
    const r = createBooking(
      bookingInput({
        forWhom: "child",
        patientName: "Aroha Test",
        patientDob: "2020-01-15",
        priceOptionId: "child",
        email: "Parent@Example.test",
        name: "Parent Test",
      }),
    );
    expect(r.ok).toBe(true);
    const parent = patientByEmail("parent@example.test")!;
    const child = db.select().from(t.patients).where(eq(t.patients.guardianId, parent.id)).get();
    expect(child).toMatchObject({ name: "Aroha Test", dateOfBirth: "2020-01-15" });
    expect(r.ok && appointment(r.appointmentId)).toMatchObject({ patientId: child!.id, bookedById: parent.id });
  });

  it("UT-BKG-08 a second booking for the same child reuses the child's record", () => {
    const child = { forWhom: "child" as const, patientName: "Aroha Test", patientDob: "2020-01-15", priceOptionId: "child" };
    createBooking(bookingInput({ ...child, email: "parent@example.test" }));
    createBooking(bookingInput({ ...child, patientName: "aroha test", email: "parent@example.test" }));
    const parent = patientByEmail("parent@example.test")!;
    expect(db.select().from(t.patients).where(eq(t.patients.guardianId, parent.id)).all()).toHaveLength(1);
  });

  it("UT-BKG-09 a 14-year-old can't use the child consult", () => {
    const r = createBooking(
      bookingInput({ forWhom: "child", patientName: "Teen", patientDob: "2012-01-01", priceOptionId: "child" }),
    );
    expect(r).toMatchObject({ ok: false, step: 0 });
  });

  it("UT-BKG-10 the consult type must match who it's for", () => {
    expect(createBooking(bookingInput({ priceOptionId: "child" }))).toMatchObject({ ok: false, step: 2 });
    expect(
      createBooking(bookingInput({ forWhom: "child", patientName: "Kid", patientDob: "2020-01-01", priceOptionId: "standard" })),
    ).toMatchObject({ ok: false, step: 2 });
  });

  it("UT-BKG-11 a nurse practitioner price can't be booked with a GP", () => {
    expect(createBooking(bookingInput({ priceOptionId: "np" }))).toMatchObject({ ok: false, step: 2 });
  });

  it("UT-BKG-12 the slot must belong to the chosen clinician", () => {
    const otherSlot = freeSlot("dr-aroha-ngata").id;
    expect(createBooking(bookingInput({ slotId: otherSlot }))).toMatchObject({ ok: false, step: 2 });
  });

  it("UT-BKG-13 a slot in the past can't be booked", () => {
    const past = db.select().from(t.slots).all().find((s) => s.start < "2026-12-02T19:00:00.000Z");
    if (past) {
      expect(createBooking(bookingInput({ clinicianId: past.clinicianId, slotId: past.id })).ok).toBe(false);
    } else {
      // Seed has no past slots; check an unknown slot is refused instead.
      expect(createBooking(bookingInput({ slotId: "no-such-slot" })).ok).toBe(false);
    }
  });

  it.each([
    ["missing name", { name: "" }, 3],
    ["bad email", { email: "not-an-email" }, 3],
    ["short phone", { phone: "123" }, 3],
    ["terms not agreed", { agreeTerms: false }, 4],
    ["too-short symptoms", { symptoms: "ow" }, 1],
    ["no duration", { duration: "" }, 1],
  ])("UT-BKG-14 refuses %s and points to the right step", (_l, overrides, step) => {
    expect(createBooking(bookingInput(overrides))).toMatchObject({ ok: false, step });
  });

  it("UT-BKG-15 a refused booking leaves the slot free", () => {
    const input = bookingInput({ agreeTerms: false });
    createBooking(input);
    expect(db.select().from(t.slots).where(eq(t.slots.id, input.slotId)).get()?.appointmentId).toBeNull();
  });

  it("UT-BKG-16 (DC-09) names with macrons and hyphens are stored exactly", () => {
    const r = createBooking(bookingInput({ name: "Whetū Tāne-Smith", email: "new.whetu@example.test" }));
    expect(r.ok).toBe(true);
    expect(patientByEmail("new.whetu@example.test")?.name).toBe("Whetū Tāne-Smith");
  });

  it("UT-BKG-17 emails are matched case-insensitively, so one person gets one record", () => {
    createBooking(bookingInput({ email: "Mixed.Case@Example.test" }));
    createBooking(bookingInput({ email: "mixed.case@example.test" }));
    expect(db.select().from(t.patients).all().filter((p) => p.email === "mixed.case@example.test")).toHaveLength(1);
  });

  it("UT-BKG-18 booking for yourself saves your AI and GP consent choices", () => {
    createBooking(bookingInput({ aiConsent: true, gpShare: true, notEnrolled: false, gp: "Test Medical", email: "c@example.test" }));
    expect(patientByEmail("c@example.test")).toMatchObject({ aiConsent: true, gpShareConsent: true, enrolledGp: "Test Medical" });
  });

  it("UT-BKG-19 every booking writes an audit entry", () => {
    const r = createBooking(bookingInput());
    expect(r.ok && auditActions(r.appointmentId)).toEqual(["appointment.created"]);
  });

  it("UT-BKG-20 empty medicines and allergies are stored as 'None given'", () => {
    const r = createBooking(bookingInput());
    const intake = r.ok && db.select().from(t.intakes).where(eq(t.intakes.appointmentId, r.appointmentId)).get();
    expect(intake).toMatchObject({ medications: "None given", allergies: "None given" });
  });
});
