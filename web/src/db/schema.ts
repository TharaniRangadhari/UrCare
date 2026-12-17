// Database tables (SQLite via Drizzle).
// Change a table here, then run `npm run db:generate` to create a migration.
// Written to move to Postgres later with small changes.

import { index, integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

const bool = (name: string) => integer(name, { mode: "boolean" });
const json = <T>(name: string) => text(name, { mode: "json" }).$type<T>();

export const clinicians = sqliteTable("clinicians", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  role: text("role", { enum: ["GP", "Nurse Practitioner"] }).notNull(),
  council: text("council", { enum: ["Medical Council of NZ", "Nursing Council of NZ"] }).notNull(),
  registrationNumber: text("registration_number").notNull(),
  registrationStatus: text("registration_status", { enum: ["Current", "Pending check"] }).notNull(),
  languages: json<string[]>("languages").notNull(),
  specialties: json<string[]>("specialties").notNull(),
  interests: json<string[]>("interests").notNull(),
  suburb: text("suburb").notNull(),
  city: text("city").notNull(),
  region: text("region").notNull(),
  bio: text("bio").notNull(),
  rating: real("rating").notNull().default(0),
  reviews: integer("reviews").notNull().default(0),
  modes: json<("video" | "phone")[]>("modes").notNull(),
});

export const priceOptions = sqliteTable("price_options", {
  id: text("id").primaryKey(),
  label: text("label").notNull(),
  description: text("description").notNull(),
  minutes: integer("minutes").notNull(),
  // Money is stored in cents (GST inclusive) to avoid rounding errors.
  priceCents: integer("price_cents").notNull(),
  clinicianRole: text("clinician_role", { enum: ["GP", "Nurse Practitioner", "Any"] }).notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const slots = sqliteTable(
  "slots",
  {
    id: text("id").primaryKey(),
    clinicianId: text("clinician_id")
      .notNull()
      .references(() => clinicians.id),
    start: text("start").notNull(), // ISO datetime (UTC)
    mode: text("mode", { enum: ["video", "phone"] }).notNull(),
    // Set when booked. Unique, so one slot can never hold two appointments.
    appointmentId: text("appointment_id").unique(),
  },
  (t) => [
    uniqueIndex("slots_clinician_start").on(t.clinicianId, t.start),
    index("slots_start").on(t.start),
  ],
);

// Adults and children. A child has a guardian_id pointing at the adult.
export const patients = sqliteTable(
  "patients",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email"), // stored lower-case
    phone: text("phone"),
    dateOfBirth: text("date_of_birth"), // YYYY-MM-DD
    enrolledGp: text("enrolled_gp"),
    guardianId: text("guardian_id"),
    // Account-level consent preferences (changed in My account).
    aiConsent: bool("ai_consent").notNull().default(false),
    gpShareConsent: bool("gp_share_consent").notNull().default(true),
    smsReminders: bool("sms_reminders").notNull().default(true),
  },
  (t) => [index("patients_email").on(t.email), index("patients_guardian").on(t.guardianId)],
);

export const appointments = sqliteTable(
  "appointments",
  {
    id: text("id").primaryKey(),
    patientId: text("patient_id")
      .notNull()
      .references(() => patients.id),
    clinicianId: text("clinician_id")
      .notNull()
      .references(() => clinicians.id),
    priceOptionId: text("price_option_id")
      .notNull()
      .references(() => priceOptions.id),
    start: text("start").notNull(),
    mode: text("mode", { enum: ["video", "phone"] }).notNull(),
    status: text("status", {
      enum: ["upcoming", "waiting", "in-progress", "completed", "cancelled"],
    }).notNull(),
    reason: text("reason").notNull(),
    aiConsent: bool("ai_consent").notNull().default(false),
    gpShareConsent: bool("gp_share_consent").notNull().default(false),
    language: text("language").notNull().default("English"),
    interpreter: bool("interpreter").notNull().default(false),
    waitingSince: text("waiting_since"), // ISO datetime when the patient joined the waiting room
    // Price at the time of booking (cents, GST inclusive), so later price changes don't alter it.
    priceCents: integer("price_cents"),
    pharmacy: text("pharmacy"),
    bookedById: text("booked_by_id"), // the adult who booked (parent, guardian or carer)
    createdAt: text("created_at"),
    cancelledAt: text("cancelled_at"),
    completedAt: text("completed_at"),
    // Clinician's private notes (never shown to the patient).
    clinicalNotes: text("clinical_notes"),
    notesUpdatedAt: text("notes_updated_at"),
  },
  (t) => [
    index("appointments_patient").on(t.patientId),
    index("appointments_clinician").on(t.clinicianId),
    index("appointments_booked_by").on(t.bookedById),
  ],
);

export const intakes = sqliteTable("intakes", {
  appointmentId: text("appointment_id")
    .primaryKey()
    .references(() => appointments.id),
  forWhom: text("for_whom", { enum: ["self", "child", "other"] }).notNull(),
  symptoms: text("symptoms").notNull(),
  duration: text("duration").notNull(),
  medications: text("medications").notNull(),
  allergies: text("allergies").notNull(),
  pregnant: bool("pregnant").notNull().default(false),
  aiDraftSummary: text("ai_draft_summary"),
});

export const visitSummaries = sqliteTable("visit_summaries", {
  appointmentId: text("appointment_id")
    .primaryKey()
    .references(() => appointments.id),
  plainEnglish: text("plain_english").notNull(),
  nextSteps: json<string[]>("next_steps").notNull(),
  prescription: json<{ reference: string; items: string[]; pharmacy: string }>("prescription"),
  sentToGp: text("sent_to_gp"),
  approvedByClinician: bool("approved_by_clinician").notNull().default(false),
  approvedAt: text("approved_at"),
  // Set only when an approved summary is released to the patient.
  sentAt: text("sent_at"),
  updatedAt: text("updated_at"),
});

// Who viewed or changed health information, and when. Append-only.
export const auditLog = sqliteTable(
  "audit_log",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    at: text("at").notNull(), // ISO datetime
    actorType: text("actor_type", { enum: ["patient", "clinician", "system"] }).notNull(),
    actorId: text("actor_id"),
    action: text("action").notNull(), // e.g. "appointment.created"
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id"),
    detail: text("detail"), // short note; never full health details
  },
  (t) => [index("audit_entity").on(t.entityType, t.entityId), index("audit_at").on(t.at)],
);
