import { describe, expect, it } from "vitest";
import {
  canViewAppointment,
  getAppointmentsFor,
  getClinician,
  getClinicianQueue,
  getClinicians,
  getIntake,
  getPatientByEmail,
  getPriceOptions,
  getSignedInEmail,
  getSlots,
  getVisitSummary,
} from "@/lib/api";
import { createBooking } from "@/lib/booking";
import { DEMO_NOW } from "@/lib/demo-clock";
import { bookingInput, signInAs } from "./support/helpers";

describe("Data reads (src/lib/api.ts)", () => {
  it("UT-API-01 seed data loads: 6 clinicians and 4 prices in order", async () => {
    expect(await getClinicians()).toHaveLength(6);
    expect((await getPriceOptions()).map((p) => p.id)).toEqual(["standard", "np", "long", "child"]);
  });

  it("UT-API-02 prices come back in dollars from cents", async () => {
    expect((await getPriceOptions()).find((p) => p.id === "standard")?.priceNzd).toBe(59);
  });

  it("UT-API-03 open slots are future, unbooked and sorted", async () => {
    const slots = await getSlots();
    expect(slots.length).toBeGreaterThan(0);
    expect(slots.every((s) => s.start >= DEMO_NOW.toISOString())).toBe(true);
    expect([...slots].sort((a, b) => a.start.localeCompare(b.start))).toEqual(slots);
  });

  it("UT-API-04 a booked slot disappears from open slots and next-available moves on", async () => {
    const before = await getSlots("dr-sione-taufa");
    const r = createBooking(bookingInput({ slotId: before[0].id }));
    expect(r.ok).toBe(true);
    const after = await getSlots("dr-sione-taufa");
    expect(after.map((s) => s.id)).not.toContain(before[0].id);
    expect((await getClinician("dr-sione-taufa"))?.nextAvailable).toBe(after[0].start);
  });

  it("UT-API-05 unknown clinician returns null", async () => {
    expect(await getClinician("dr-nobody")).toBeNull();
  });

  it("UT-API-06 the signed-in email comes from the demo cookie", async () => {
    expect(await getSignedInEmail()).toBeNull();
    signInAs("Whetu@Example.test");
    expect(await getSignedInEmail()).toBe("whetu@example.test");
  });

  it("UT-API-07 a patient's appointments include their children's", async () => {
    const me = await getPatientByEmail("whetu@example.test");
    expect(me?.dependants.map((d) => d.name)).toEqual(["Kahu Tāne-Smith"]);
    const appts = await getAppointmentsFor(me!.id);
    expect(appts.map((a) => a.patientName)).toEqual(
      expect.arrayContaining(["Whetū Tāne-Smith", "Kahu Tāne-Smith"]),
    );
  });

  it("UT-API-08 (DC-17) a patient can't view someone else's appointment", async () => {
    const me = await getPatientByEmail("whetu@example.test");
    expect(await canViewAppointment(me!.id, "apt-0981")).toBe(true); // own
    expect(await canViewAppointment(me!.id, "apt-0877")).toBe(true); // child's
    expect(await canViewAppointment(me!.id, "apt-1043")).toBe(false); // another patient
  });

  it("UT-API-09 seeded visit summaries are visible; past consults show summaryReady", async () => {
    expect((await getVisitSummary("apt-0981"))?.prescription?.reference).toMatch(/^NZePS-TEST/);
    const me = await getPatientByEmail("whetu@example.test");
    const past = (await getAppointmentsFor(me!.id)).find((a) => a.id === "apt-0981");
    expect(past?.summaryReady).toBe(true);
  });

  it("UT-API-10 the clinician queue lists today's open appointments with waiting time", async () => {
    const queue = await getClinicianQueue();
    expect(queue.map((q) => q.id)).toEqual(["apt-1042", "apt-1043", "apt-1044", "apt-1045"]);
    expect(queue[0]).toMatchObject({ status: "waiting", waitingMinutes: 3 });
  });

  it("UT-API-11 intake age is worked out from the date of birth", async () => {
    expect((await getIntake("apt-1042"))?.age).toBe(34);
  });

  it("UT-API-12 an unknown email has no patient record", async () => {
    expect(await getPatientByEmail("nobody@example.test")).toBeNull();
  });
});
