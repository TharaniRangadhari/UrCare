// Child process used by the concurrency test (UT-BKG-21).
// Waits until a shared start time, then tries to book the given slot, and prints the result.
// Run with: node <tsx cli> --conditions=react-server book-worker.ts <slotId> <email> <startAtMs>
import { createBooking } from "../../../src/lib/booking";

const [slotId, email, startAt] = process.argv.slice(2);

// Busy-wait so every worker calls createBooking at (almost) the same instant.
while (Date.now() < Number(startAt)) {
  /* wait */
}

const r = createBooking({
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
  clinicianId: "dr-sione-taufa",
  slotId,
  name: "Race Test",
  email,
  phone: "021 000 0000",
  language: "English",
  interpreter: false,
  gp: "",
  notEnrolled: true,
  pharmacy: "",
  aiConsent: false,
  gpShare: false,
  agreeTerms: true,
});
process.stdout.write(JSON.stringify({ ok: r.ok }));
