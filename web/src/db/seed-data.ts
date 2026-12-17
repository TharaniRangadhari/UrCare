// SEED DATA ONLY. Every person here is invented; no real patients or clinicians.
// Registration numbers are fake. Loaded into the database by `npm run db:setup`.

import type {
  Appointment,
  Clinician,
  IntakeRecord,
  PriceOption,
  Slot,
  VisitSummary,
} from "../lib/types";
import { DEMO_NOW } from "../lib/demo-clock";

export const priceOptions: PriceOption[] = [
  {
    id: "standard",
    label: "Standard consult",
    description: "One new or ongoing concern with a GP.",
    minutes: 15,
    priceNzd: 59,
    clinicianRole: "GP",
  },
  {
    id: "np",
    label: "Nurse practitioner consult",
    description: "Minor illness, repeat medicine reviews, sexual health, skin checks by photo.",
    minutes: 15,
    priceNzd: 45,
    clinicianRole: "Nurse Practitioner",
  },
  {
    id: "long",
    label: "Long consult",
    description: "More than one concern, or a more detailed conversation.",
    minutes: 30,
    priceNzd: 99,
    clinicianRole: "GP",
  },
  {
    id: "child",
    label: "Child consult (6 months to 13 years)",
    description: "A parent or guardian must be present for the whole consult.",
    minutes: 15,
    priceNzd: 39,
    clinicianRole: "Any",
  },
];

// Fixed "now" keeps mock times stable between server and client renders.
const base = DEMO_NOW;
const at = (dayOffset: number, hour: number, minute = 0) => {
  const d = new Date(base);
  d.setDate(d.getDate() + dayOffset);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
};

export const clinicians: Clinician[] = [
  {
    id: "dr-aroha-ngata",
    name: "Dr Aroha Ngata",
    role: "GP",
    council: "Medical Council of NZ",
    registrationNumber: "MC-00000-TEST",
    registrationStatus: "Current",
    languages: ["English", "Te reo Māori"],
    specialties: ["General practice","Women's health"],
    location: { suburb: "Kerikeri", city: "Kerikeri", region: "Northland" },
    interests: ["Whānau health", "Long-term conditions", "Women's health"],
    bio: "Vocationally registered GP with 12 years in general practice across Te Tai Tokerau and Tāmaki Makaurau.",
    rating: 4.9,
    reviews: 312,
    nextAvailable: at(0, 9, 30),
    modes: ["video", "phone"],
  },
  {
    id: "dr-sione-taufa",
    name: "Dr Sione Taufa",
    role: "GP",
    council: "Medical Council of NZ",
    registrationNumber: "MC-00001-TEST",
    registrationStatus: "Current",
    languages: ["English", "Tongan"],
    specialties: ["General practice","Diabetes care"],
    location: { suburb: "Ōtāhuhu", city: "Auckland", region: "Auckland" },
    interests: ["Men's health", "Diabetes", "Pacific health"],
    bio: "GP based in South Auckland with a focus on preventive care and Pacific families.",
    rating: 4.8,
    reviews: 207,
    nextAvailable: at(0, 10, 15),
    modes: ["video", "phone"],
  },
  {
    id: "np-mei-chen",
    name: "Mei Chen",
    role: "Nurse Practitioner",
    council: "Nursing Council of NZ",
    registrationNumber: "NC-00002-TEST",
    registrationStatus: "Current",
    languages: ["English", "Mandarin", "Cantonese"],
    specialties: ["Urgent care","Sexual health"],
    location: { suburb: "Riccarton", city: "Christchurch", region: "Canterbury" },
    interests: ["Minor illness", "Sexual health", "Repeat medicines"],
    bio: "Nurse practitioner with a background in urgent care and community clinics in Ōtautahi Christchurch.",
    rating: 4.9,
    reviews: 154,
    nextAvailable: at(0, 9, 0),
    modes: ["video", "phone"],
  },
  {
    id: "dr-priya-raman",
    name: "Dr Priya Raman",
    role: "GP",
    council: "Medical Council of NZ",
    registrationNumber: "MC-00003-TEST",
    registrationStatus: "Current",
    languages: ["English", "Hindi", "Tamil"],
    specialties: ["General practice","Paediatrics","Dermatology"],
    location: { suburb: "Te Aro", city: "Wellington", region: "Wellington" },
    interests: ["Children's health", "Skin", "Mental wellbeing"],
    bio: "GP in Te Whanganui-a-Tara Wellington. Enjoys helping newcomers find their way around the NZ health system.",
    rating: 4.7,
    reviews: 98,
    nextAvailable: at(0, 13, 0),
    modes: ["video"],
  },
  {
    id: "np-tom-walker",
    name: "Tom Walker",
    role: "Nurse Practitioner",
    council: "Nursing Council of NZ",
    registrationNumber: "NC-00004-TEST",
    registrationStatus: "Current",
    languages: ["English", "NZ Sign Language"],
    specialties: ["Rural health","Travel medicine"],
    location: { suburb: "Greymouth", city: "Greymouth", region: "West Coast" },
    interests: ["Rural health", "Minor injuries", "Travel health"],
    bio: "Rural nurse practitioner from Te Tai Poutini West Coast. Comfortable with phone consults on patchy connections.",
    rating: 4.8,
    reviews: 121,
    nextAvailable: at(1, 8, 30),
    modes: ["phone", "video"],
  },
  {
    id: "dr-leilani-faleolo",
    name: "Dr Leilani Faleolo",
    role: "GP",
    council: "Medical Council of NZ",
    registrationNumber: "MC-00005-TEST",
    registrationStatus: "Pending check",
    languages: ["English", "Samoan"],
    specialties: ["General practice","Youth health","Sexual health"],
    location: { suburb: "Porirua", city: "Porirua", region: "Wellington" },
    interests: ["Youth health", "Contraception", "Asthma"],
    bio: "GP with a background in youth one-stop-shop services in Porirua.",
    rating: 4.9,
    reviews: 64,
    nextAvailable: at(1, 11, 0),
    modes: ["video", "phone"],
  },
];

export const slots: Slot[] = clinicians.flatMap((c, ci) =>
  [0, 1, 2].flatMap((day) =>
    [9, 10, 11, 13, 14, 16, 18].flatMap((hour, hi) =>
      (hi + ci + day) % 3 === 0
        ? []
        : [
            {
              id: `${c.id}-${day}-${hour}`,
              clinicianId: c.id,
              start: at(day, hour, (ci * 15) % 60),
              mode: c.modes[(hi + day) % c.modes.length],
            },
          ],
    ),
  ),
);

export const currentPatient = {
  id: "pt-001",
  name: "Whetū Tāne-Smith",
  email: "whetu@example.test",
  enrolledGp: "Harbourview Medical Centre (fictional)",
  dependants: [{ id: "pt-002", name: "Kahu Tāne-Smith", age: 7 }],
};

export const appointments: Appointment[] = [
  {
    id: "apt-1042",
    patientId: "pt-001",
    patientName: "Whetū Tāne-Smith",
    clinicianId: "dr-aroha-ngata",
    priceOptionId: "standard",
    start: at(0, 9, 30),
    mode: "video",
    status: "upcoming",
    reason: "Sore throat and fever for 3 days",
    aiConsent: true,
    gpShareConsent: true,
    language: "English",
    interpreter: false,
  },
  {
    id: "apt-0981",
    patientId: "pt-001",
    patientName: "Whetū Tāne-Smith",
    clinicianId: "np-mei-chen",
    priceOptionId: "np",
    start: at(-21, 18, 0),
    mode: "phone",
    status: "completed",
    reason: "Repeat asthma inhaler",
    aiConsent: false,
    gpShareConsent: true,
    language: "English",
    interpreter: false,
  },
  {
    id: "apt-0877",
    patientId: "pt-002",
    patientName: "Kahu Tāne-Smith",
    clinicianId: "dr-priya-raman",
    priceOptionId: "child",
    start: at(-60, 16, 0),
    mode: "video",
    status: "completed",
    reason: "Itchy rash on arms",
    aiConsent: true,
    gpShareConsent: false,
    language: "English",
    interpreter: false,
  },
];

// Clinician queue for Dr Aroha Ngata (the signed-in clinician in the mock).
export const clinicianQueue: (Appointment & { waitingMinutes?: number })[] = [
  { ...appointments[0], status: "waiting", waitingMinutes: 3 },
  {
    id: "apt-1043",
    patientId: "pt-010",
    patientName: "Ana Lopez-Hēmi",
    clinicianId: "dr-aroha-ngata",
    priceOptionId: "standard",
    start: at(0, 9, 45),
    mode: "phone",
    status: "upcoming",
    reason: "Painful urination since yesterday",
    aiConsent: true,
    gpShareConsent: false,
    language: "Spanish",
    interpreter: true,
  },
  {
    id: "apt-1044",
    patientId: "pt-011",
    patientName: "Rawiri Pōtae",
    clinicianId: "dr-aroha-ngata",
    priceOptionId: "long",
    start: at(0, 10, 0),
    mode: "video",
    status: "upcoming",
    reason: "Blood pressure review and new medicine questions",
    aiConsent: false,
    gpShareConsent: true,
    language: "Te reo Māori",
    interpreter: false,
  },
  {
    id: "apt-1045",
    patientId: "pt-012",
    patientName: "Jun Park",
    clinicianId: "dr-aroha-ngata",
    priceOptionId: "standard",
    start: at(0, 10, 30),
    mode: "video",
    status: "upcoming",
    reason: "Eczema flare on hands",
    aiConsent: true,
    gpShareConsent: true,
    language: "Korean",
    interpreter: true,
  },
];

export const intakes: Record<string, IntakeRecord> = {
  "apt-1042": {
    appointmentId: "apt-1042",
    patientName: "Whetū Tāne-Smith",
    age: 34,
    forWhom: "self",
    symptoms:
      "Sore throat, worse when swallowing. Fever up to 38.4 at home. Tired. No cough. Kids at home had a cold last week.",
    duration: "3 days",
    medications: "Salbutamol inhaler as needed",
    allergies: "Penicillin (rash as a child)",
    pregnant: false,
    enrolledGp: "Harbourview Medical Centre (fictional)",
    aiDraftSummary:
      "34-year-old presenting with 3 days of sore throat, odynophagia and self-reported fever to 38.4 °C. Denies cough. Household contacts with recent URTI. Reports penicillin allergy (childhood rash). Uses salbutamol PRN. No red-flag answers recorded at triage.",
  },
  "apt-1043": {
    appointmentId: "apt-1043",
    patientName: "Ana Lopez-Hēmi",
    age: 28,
    forWhom: "self",
    symptoms: "Burning when passing urine, needing to go often. No fever. No back pain.",
    duration: "1 day",
    medications: "None",
    allergies: "None known",
    pregnant: false,
    aiDraftSummary:
      "28-year-old with 1 day of dysuria and frequency. Denies fever and flank pain. Not pregnant. No regular medicines, NKDA. Spanish interpreter requested.",
  },
  "apt-1044": {
    appointmentId: "apt-1044",
    patientName: "Rawiri Pōtae",
    age: 61,
    forWhom: "self",
    symptoms: "Home BP readings around 150/95. Wants to discuss whether to change medicine.",
    duration: "Ongoing",
    medications: "Cilazapril 5 mg daily",
    allergies: "None known",
    pregnant: false,
  },
  "apt-1045": {
    appointmentId: "apt-1045",
    patientName: "Jun Park",
    age: 41,
    forWhom: "self",
    symptoms: "Red, cracked, itchy skin on both hands. Worse after work (dishwashing).",
    duration: "2 weeks",
    medications: "Emollient cream",
    allergies: "None known",
    pregnant: false,
    aiDraftSummary:
      "41-year-old with 2 weeks of bilateral hand dermatitis, aggravated by occupational wet work. Using emollient. Korean interpreter requested.",
  },
};

export const visitSummaries: Record<string, VisitSummary> = {
  "apt-0981": {
    appointmentId: "apt-0981",
    clinicianId: "np-mei-chen",
    date: at(-21, 18, 0),
    plainEnglish:
      "We talked about your asthma. You said it has been well controlled and you use your reliever inhaler about once a week, usually when exercising in cold air. Your breathing sounded normal on the call. We agreed to repeat your reliever inhaler.",
    nextSteps: [
      "Collect your inhaler from the pharmacy below.",
      "If you need your reliever more than twice a week, book a review.",
      "If you are too breathless to speak in sentences, call 111.",
    ],
    prescription: {
      reference: "NZePS-TEST-7F3K-21Q9",
      items: ["Salbutamol inhaler 100 mcg/dose, 1 inhaler"],
      pharmacy: "Kōwhai Pharmacy, Ponsonby (fictional)",
    },
    sentToGp: "Harbourview Medical Centre (fictional)",
    approvedByClinician: true,
  },
  "apt-0877": {
    appointmentId: "apt-0877",
    clinicianId: "dr-priya-raman",
    date: at(-60, 16, 0),
    plainEnglish:
      "Kahu has a dry, itchy rash on the inner arms that looks like eczema. There were no signs of infection on the video. We talked about keeping the skin moisturised and avoiding hot baths.",
    nextSteps: [
      "Use a thick moisturiser at least twice a day.",
      "Book again if the rash weeps, crusts, or Kahu gets a fever.",
    ],
    approvedByClinician: true,
  },
};
