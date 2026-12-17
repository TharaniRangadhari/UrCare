// Shared domain types. These mirror the data model in the plan (2 Design):
// patients, guardians, clinicians, appointments, intake, consent, notes,
// prescription references, summaries. The backend should return these shapes.

export type ClinicianRole = "GP" | "Nurse Practitioner";
export type ConsultMode = "video" | "phone";

export interface Clinician {
  id: string;
  name: string;
  role: ClinicianRole;
  council: "Medical Council of NZ" | "Nursing Council of NZ";
  registrationNumber: string;
  registrationStatus: "Current" | "Pending check";
  languages: string[];
  specialties: string[];
  interests: string[];
  location: { suburb: string; city: string; region: string };
  bio: string;
  pronouns?: string;
  rating: number;
  reviews: number;
  nextAvailable: string; // ISO datetime
  modes: ConsultMode[];
}

export interface PriceOption {
  id: string;
  label: string;
  description: string;
  minutes: number;
  priceNzd: number; // GST inclusive
  clinicianRole: ClinicianRole | "Any";
}

export interface Slot {
  id: string;
  clinicianId: string;
  start: string; // ISO datetime
  mode: ConsultMode;
}

export type AppointmentStatus =
  | "upcoming"
  | "waiting"
  | "in-progress"
  | "completed"
  | "cancelled";

export interface Appointment {
  id: string;
  patientId: string;
  patientName: string;
  clinicianId: string;
  priceOptionId: string;
  start: string;
  mode: ConsultMode;
  status: AppointmentStatus;
  reason: string;
  aiConsent: boolean;
  gpShareConsent: boolean;
  language: string;
  interpreter: boolean;
  priceNzd?: number; // price paid at booking
  summaryReady?: boolean; // an approved visit summary has been sent
}

export interface IntakeRecord {
  appointmentId: string;
  patientName: string;
  age: number;
  forWhom: "self" | "child" | "other";
  symptoms: string;
  duration: string;
  medications: string;
  allergies: string;
  pregnant: boolean;
  aiDraftSummary?: string;
  enrolledGp?: string;
}

export interface VisitSummary {
  appointmentId: string;
  clinicianId: string;
  date: string;
  plainEnglish: string;
  nextSteps: string[];
  prescription?: {
    reference: string;
    items: string[];
    pharmacy: string;
  };
  sentToGp?: string;
  approvedByClinician: boolean;
}
