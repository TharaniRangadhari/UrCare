"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import type { Clinician, ConsultMode, PriceOption, Slot } from "@/lib/types";
import { redFlagQuestions, runTriage, type TriageOutcome } from "@/lib/triage";
import { formatDateTime, formatDay, formatTime, nzd } from "@/lib/format";
import { DEMO_NOW } from "@/lib/demo-clock";
import { StopScreen } from "@/components/StopScreen";
import { RegistrationBadge } from "@/components/RegistrationBadge";
import { useSession } from "@/lib/mock-session";
import type { BookingResult } from "@/lib/booking";
import { bookAppointment } from "./actions";

type Booked = Extract<BookingResult, { ok: true }>;

const STEPS = ["Who", "Symptoms", "Time", "Details", "Pay"] as const;

type ForWhom = "self" | "child" | "other";

interface FormState {
  forWhom: ForWhom | null;
  childName: string;
  childDob: string;
  symptoms: string;
  duration: string;
  medications: string;
  allergies: string;
  redFlags: string[];
  noneApply: boolean;
  pregnant: "yes" | "no" | "na" | null;
  priceOptionId: string | null;
  clinicianId: string | null;
  slotId: string | null;
  mode: ConsultMode | null;
  name: string;
  email: string;
  phone: string;
  language: string;
  interpreter: boolean;
  gp: string;
  notEnrolled: boolean;
  pharmacy: string;
  aiConsent: "yes" | "no" | null;
  gpShare: boolean;
  agreeTerms: boolean;
}

const TODAY = DEMO_NOW;

function ageInMonths(dob: string) {
  if (!dob) return undefined;
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return undefined;
  return (TODAY.getFullYear() - d.getFullYear()) * 12 + (TODAY.getMonth() - d.getMonth()) - (TODAY.getDate() < d.getDate() ? 1 : 0);
}

export function BookingWizard({
  clinicians,
  prices,
  slots,
  languages,
}: {
  clinicians: Clinician[];
  prices: PriceOption[];
  slots: Slot[];
  languages: string[];
}) {
  const params = useSearchParams();
  const presetClinician = params.get("clinician");
  const presetSlot = params.get("slot");
  const presetType = params.get("type");

  const [step, setStep] = useState(0);
  const router = useRouter();
  const { session } = useSession();
  const [booked, setBooked] = useState<Booked | null>(null);
  const [pending, startTransition] = useTransition();
  const [stop, setStop] = useState<Extract<TriageOutcome, { stop: true }> | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const [f, setF] = useState<FormState>({
    forWhom: null,
    childName: "",
    childDob: "",
    symptoms: "",
    duration: "",
    medications: "",
    allergies: "",
    redFlags: [],
    noneApply: false,
    pregnant: null,
    priceOptionId: presetType,
    clinicianId: presetClinician,
    slotId: presetSlot,
    mode: (slots.find((s) => s.id === presetSlot)?.mode as ConsultMode) ?? null,
    name: "",
    email: "",
    phone: "",
    language: "English",
    interpreter: false,
    gp: "",
    notEnrolled: false,
    pharmacy: "",
    aiConsent: null,
    gpShare: true,
    agreeTerms: false,
  });
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF((p) => ({ ...p, [k]: v }));

  useEffect(() => {
    headingRef.current?.focus();
  }, [step, booked, stop]);

  const clinician = clinicians.find((c) => c.id === f.clinicianId) ?? null;
  const slot = slots.find((s) => s.id === f.slotId) ?? null;

  const availablePrices = useMemo(() => {
    if (f.forWhom === "child") return prices.filter((p) => p.id === "child");
    return prices.filter((p) => p.id !== "child");
  }, [f.forWhom, prices]);

  const priceOption =
    availablePrices.find((p) => p.id === f.priceOptionId) ?? null;

  const eligibleClinicians = useMemo(() => {
    if (!priceOption || priceOption.clinicianRole === "Any") return clinicians;
    return clinicians.filter((c) => c.role === priceOption.clinicianRole);
  }, [priceOption, clinicians]);

  const clinicianSlots = useMemo(
    () => (clinician ? slots.filter((s) => s.clinicianId === clinician.id) : []),
    [clinician, slots],
  );

  function validate(): string[] {
    const e: string[] = [];
    if (step === 0) {
      if (!f.forWhom) e.push("Choose who the consult is for.");
      if (f.forWhom === "child" || f.forWhom === "other") {
        const who = f.forWhom === "child" ? "your child's" : "their";
        if (!f.childName.trim()) e.push(`Enter ${who} full name.`);
        if (!f.childDob) e.push(`Enter ${who} date of birth.`);
      }
    }
    if (step === 1) {
      if (f.symptoms.trim().length < 5) e.push("Tell us a little about what's going on.");
      if (!f.duration) e.push("Choose how long this has been going on.");
      if (!f.noneApply && f.redFlags.length === 0)
        e.push("Tick any that apply, or tick “None of these”.");
      if (f.forWhom !== "child" && !f.pregnant) e.push("Answer the pregnancy question.");
    }
    if (step === 2) {
      if (!priceOption) e.push("Choose a consult type.");
      if (!clinician) e.push("Choose a clinician.");
      if (!slot) e.push("Choose a time.");
    }
    if (step === 3) {
      if (!f.name.trim()) e.push("Enter your full name.");
      if (!/^\S+@\S+\.\S+$/.test(f.email)) e.push("Enter a valid email address.");
      if (f.phone.replace(/\D/g, "").length < 8) e.push("Enter a mobile number.");
      if (!f.aiConsent) e.push("Tell us whether you agree to AI-drafted notes.");
    }
    if (step === 4) {
      if (!f.agreeTerms) e.push("Agree to the terms to continue.");
    }
    return e;
  }

  function next() {
    const e = validate();
    setErrors(e);
    if (e.length) return;

    if (step === 0 && f.forWhom === "child") {
      const months = ageInMonths(f.childDob);
      const outcome = runTriage({ symptoms: "", ageMonths: months, checked: [] });
      if (outcome.stop) return setStop(outcome);
    }
    if (step === 1) {
      const outcome = runTriage({
        symptoms: f.symptoms,
        ageMonths: f.forWhom === "child" ? ageInMonths(f.childDob) : undefined,
        pregnant: f.pregnant === "yes",
        checked: f.redFlags,
      });
      if (outcome.stop) return setStop(outcome);
      // Child bookings are always the child consult type.
      if (f.forWhom === "child") set("priceOptionId", "child");
    }
    if (step === 4) {
      submitBooking();
      return;
    }
    if (step === 2 && session?.role === "patient") {
      setF((p) => ({ ...p, name: p.name || session.name, email: p.email || session.email }));
    }
    setStep((s) => s + 1);
  }

  function submitBooking() {
    if (!f.forWhom || !f.priceOptionId || !f.clinicianId || !f.slotId) return;
    const input = {
      forWhom: f.forWhom,
      patientName: f.childName,
      patientDob: f.childDob,
      symptoms: f.symptoms,
      duration: f.duration,
      medications: f.medications,
      allergies: f.allergies,
      redFlags: f.redFlags,
      pregnant: f.pregnant,
      priceOptionId: f.priceOptionId,
      clinicianId: f.clinicianId,
      slotId: f.slotId,
      name: f.name,
      email: f.email,
      phone: f.phone,
      language: f.language,
      interpreter: f.interpreter,
      gp: f.gp,
      notEnrolled: f.notEnrolled,
      pharmacy: f.pharmacy,
      aiConsent: f.aiConsent === "yes",
      gpShare: f.gpShare,
      agreeTerms: f.agreeTerms,
    };
    startTransition(async () => {
      let result: BookingResult;
      try {
        result = await bookAppointment(input);
      } catch {
        setErrors(["Something went wrong saving your booking. Nothing was charged. Please try again."]);
        return;
      }
      if (result.ok) {
        setBooked(result);
        return;
      }
      if ("stop" in result) {
        setStop(result.stop);
        return;
      }
      setErrors([result.error]);
      setStep(result.step);
      if (result.slotTaken) {
        setF((p) => ({ ...p, slotId: null, mode: null }));
        router.refresh(); // reload the free times
      }
    });
  }

  function back() {
    setErrors([]);
    setStep((s) => Math.max(0, s - 1));
  }

  if (stop) {
    return (
      <div className="space-y-6">
        <h1 ref={headingRef} tabIndex={-1} className="sr-only">Booking stopped</h1>
        <StopScreen
          outcome={stop}
          onBack={() => {
            setStop(null);
            set("redFlags", []);
            set("noneApply", false);
          }}
        />
      </div>
    );
  }

  if (booked) {
    return (
      <div className="space-y-6">
        <div className="card border-teal-600 bg-teal-50 text-center">
          <p className="text-5xl" aria-hidden>✓</p>
          <h1 ref={headingRef} tabIndex={-1} className="mt-3 text-3xl font-bold">You&apos;re booked</h1>
          <p className="mt-2 text-lg text-ink-700">
            {booked.priceLabel} with {booked.clinicianName}
            <br />
            <strong>{formatDateTime(booked.start)}</strong> by {booked.mode}
          </p>
          <p className="mt-2 text-ink-500">
            Booking reference <strong className="font-mono text-ink-900">{booked.reference}</strong> ·{" "}
            {nzd(booked.priceNzd)} incl. GST
          </p>
          <p className="mt-1 text-sm text-ink-500">Prototype: saved to the database, but no payment was taken.</p>
        </div>
        <div className="card space-y-3">
          <h2 className="text-xl font-semibold">What happens next</h2>
          <ul className="space-y-2 text-ink-700">
            <li>• We&apos;ll email your receipt to {f.email}.</li>
            <li>• We&apos;ll text you 15 minutes before your consult with a link to join.</li>
            <li>• {booked.clinicianName} will read your answers before the call.</li>
            {f.interpreter && <li>• A {f.language} interpreter will join the call.</li>}
          </ul>
          {session?.email.toLowerCase() !== f.email.trim().toLowerCase() && (
            <p className="rounded-xl bg-teal-50 p-3 text-sm text-teal-800">
              To see this booking in My account, sign in with <strong>{f.email.trim()}</strong>.
            </p>
          )}
          <p className="rounded-xl bg-alert-50 p-3 text-sm text-alert-700">
            If you get worse before your appointment — for example chest pain or trouble breathing — call 111.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href={`/consult/${booked.appointmentId}`} className="btn-primary">Go to waiting room</Link>
          <Link href="/account" className="btn-secondary">View my appointments</Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Progress */}
      <nav aria-label="Booking progress">
        <ol className="flex items-center gap-2">
          {STEPS.map((s, i) => (
            <li key={s} className="flex flex-1 flex-col gap-1.5">
              <span
                className={`h-2 rounded-full ${i <= step ? "bg-teal-600" : "bg-sand-200"}`}
                aria-hidden
              />
              <span
                className={`text-xs font-medium sm:text-sm ${i === step ? "text-teal-800" : "text-ink-500"}`}
                aria-current={i === step ? "step" : undefined}
              >
                {i + 1}. {s}
              </span>
            </li>
          ))}
        </ol>
      </nav>

      {errors.length > 0 && (
        <div role="alert" className="mt-6 rounded-xl border-2 border-alert-600 bg-alert-50 p-4">
          <p className="font-semibold text-alert-700">Please check:</p>
          <ul className="mt-1 list-disc pl-5 text-alert-700">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}

      <form
        className="mt-8 space-y-6"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          next();
        }}
      >
        {step === 0 && (
          <>
            <h1 ref={headingRef} tabIndex={-1} className="text-3xl font-bold">Who is this consult for?</h1>
            <fieldset className="grid gap-3">
              <legend className="sr-only">Who is this consult for?</legend>
              {(
                [
                  ["self", "Me", "I'm 14 or older and booking for myself"],
                  ["child", "My child", "Aged 6 months to 13 years. You'll need to be with them."],
                  ["other", "Someone I care for", "An adult who has asked you to help them book"],
                ] as const
              ).map(([v, t, d]) => (
                <ChoiceCard
                  key={v}
                  name="forWhom"
                  checked={f.forWhom === v}
                  onChange={() => set("forWhom", v)}
                  title={t}
                  description={d}
                />
              ))}
            </fieldset>
            {(f.forWhom === "child" || f.forWhom === "other") && (
              <div className="card grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="childName" className="label">
                    {f.forWhom === "child" ? "Child's full name" : "Their full name"}
                  </label>
                  <input id="childName" className="input" value={f.childName} onChange={(e) => set("childName", e.target.value)} />
                </div>
                <div>
                  <label htmlFor="childDob" className="label">
                    {f.forWhom === "child" ? "Child's date of birth" : "Their date of birth"}
                  </label>
                  <input id="childDob" type="date" className="input" value={f.childDob} onChange={(e) => set("childDob", e.target.value)} />
                </div>
              </div>
            )}
          </>
        )}

        {step === 1 && (
          <>
            <h1 ref={headingRef} tabIndex={-1} className="text-3xl font-bold">What&apos;s going on?</h1>
            <div>
              <label htmlFor="symptoms" className="label">Describe the main problem in your own words</label>
              <p id="symptoms-hint" className="hint mb-2">For example: &ldquo;Sore throat and fever since Sunday, hard to swallow.&rdquo; Any language is fine.</p>
              <textarea
                id="symptoms"
                aria-describedby="symptoms-hint"
                rows={4}
                className="input"
                value={f.symptoms}
                onChange={(e) => set("symptoms", e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="duration" className="label">How long has this been going on?</label>
              <select id="duration" className="input" value={f.duration} onChange={(e) => set("duration", e.target.value)}>
                <option value="">Choose…</option>
                <option>Today</option>
                <option>1 to 3 days</option>
                <option>4 to 7 days</option>
                <option>1 to 4 weeks</option>
                <option>More than a month</option>
              </select>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="medications" className="label">Medicines you take</label>
                <p id="medications-hint" className="hint mb-2">Include the pill, inhalers and supplements. Leave blank if none.</p>
                <textarea
                  id="medications"
                  aria-describedby="medications-hint"
                  rows={2}
                  className="input"
                  value={f.medications}
                  onChange={(e) => set("medications", e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="allergies" className="label">Allergies</label>
                <p id="allergies-hint" className="hint mb-2">Medicines or foods, and what happens. Leave blank if none.</p>
                <textarea
                  id="allergies"
                  aria-describedby="allergies-hint"
                  rows={2}
                  className="input"
                  value={f.allergies}
                  onChange={(e) => set("allergies", e.target.value)}
                />
              </div>
            </div>

            <fieldset className="card border-2 border-alert-600/30">
              <legend className="px-1 text-lg font-semibold">Do any of these apply right now?</legend>
              <p className="hint mb-3">These need urgent help rather than an online consult.</p>
              <div className="grid gap-2">
                {redFlagQuestions.map((q) => (
                  <label key={q.id} className="flex cursor-pointer items-start gap-3 rounded-lg p-2 hover:bg-sand-100">
                    <input
                      type="checkbox"
                      className="mt-1 h-5 w-5 accent-alert-600"
                      checked={f.redFlags.includes(q.id)}
                      onChange={(e) => {
                        set("noneApply", false);
                        set(
                          "redFlags",
                          e.target.checked ? [...f.redFlags, q.id] : f.redFlags.filter((x) => x !== q.id),
                        );
                      }}
                    />
                    <span>{q.label}</span>
                  </label>
                ))}
                <label className="mt-1 flex cursor-pointer items-start gap-3 rounded-lg border-t border-sand-200 p-2 pt-3 hover:bg-sand-100">
                  <input
                    type="checkbox"
                    className="mt-1 h-5 w-5 accent-teal-600"
                    checked={f.noneApply}
                    onChange={(e) => {
                      set("noneApply", e.target.checked);
                      if (e.target.checked) set("redFlags", []);
                    }}
                  />
                  <span className="font-medium">None of these</span>
                </label>
              </div>
            </fieldset>

            {f.forWhom !== "child" && (
              <fieldset>
                <legend className="label">Is the patient pregnant, or could they be?</legend>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      ["yes", "Yes"],
                      ["no", "No"],
                      ["na", "Not applicable"],
                    ] as const
                  ).map(([v, l]) => (
                    <Pill key={v} name="pregnant" checked={f.pregnant === v} onChange={() => set("pregnant", v)} label={l} />
                  ))}
                </div>
              </fieldset>
            )}
          </>
        )}

        {step === 2 && (
          <>
            <h1 ref={headingRef} tabIndex={-1} className="text-3xl font-bold">Choose a consult and time</h1>
            <fieldset className="grid gap-3">
              <legend className="label">Consult type</legend>
              {availablePrices.map((p) => (
                <ChoiceCard
                  key={p.id}
                  name="price"
                  checked={f.priceOptionId === p.id}
                  onChange={() => {
                    set("priceOptionId", p.id);
                    if (clinician && p.clinicianRole !== "Any" && clinician.role !== p.clinicianRole) {
                      set("clinicianId", null);
                      set("slotId", null);
                    }
                  }}
                  title={p.label}
                  description={`${p.minutes} min · ${p.description}`}
                  aside={<span className="text-xl font-bold text-teal-800">{nzd(p.priceNzd)}</span>}
                />
              ))}
            </fieldset>

            {priceOption && (
              <fieldset className="grid gap-3">
                <legend className="label">Clinician</legend>
                {eligibleClinicians.map((c) => (
                  <ChoiceCard
                    key={c.id}
                    name="clinician"
                    checked={f.clinicianId === c.id}
                    onChange={() => {
                      set("clinicianId", c.id);
                      set("slotId", null);
                    }}
                    title={`${c.name} · ${c.role}`}
                    description={`Speaks ${c.languages.join(", ")} · Next: ${formatDateTime(c.nextAvailable)}`}
                    aside={<RegistrationBadge c={c} />}
                  />
                ))}
              </fieldset>
            )}

            {clinician && (
              <fieldset>
                <legend className="label">Time (NZ time)</legend>
                <div className="space-y-4">
                  {Object.entries(
                    clinicianSlots.reduce<Record<string, Slot[]>>((acc, s) => {
                      (acc[formatDay(s.start)] ??= []).push(s);
                      return acc;
                    }, {}),
                  ).map(([day, ds]) => (
                    <div key={day}>
                      <p className="mb-2 font-medium text-ink-700">{day}</p>
                      <div className="flex flex-wrap gap-2">
                        {ds.map((s) => (
                          <Pill
                            key={s.id}
                            name="slot"
                            checked={f.slotId === s.id}
                            onChange={() => {
                              set("slotId", s.id);
                              set("mode", s.mode);
                            }}
                            label={`${formatTime(s.start)} · ${s.mode}`}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </fieldset>
            )}
          </>
        )}

        {step === 3 && (
          <>
            <h1 ref={headingRef} tabIndex={-1} className="text-3xl font-bold">Your details</h1>
            <div className="card grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="name" className="label">
                  {f.forWhom === "self" ? "Your full name" : "Your full name (parent, guardian or carer)"}
                </label>
                <input id="name" autoComplete="name" className="input" value={f.name} onChange={(e) => set("name", e.target.value)} />
                <p className="hint mt-1">Macrons and hyphens are welcome, e.g. Whetū Tāne-Smith.</p>
              </div>
              <div>
                <label htmlFor="email" className="label">Email</label>
                <input id="email" type="email" autoComplete="email" className="input" value={f.email} onChange={(e) => set("email", e.target.value)} />
              </div>
              <div>
                <label htmlFor="phone" className="label">Mobile</label>
                <input id="phone" type="tel" autoComplete="tel" className="input" placeholder="021 123 4567" value={f.phone} onChange={(e) => set("phone", e.target.value)} />
              </div>
              <div>
                <label htmlFor="language" className="label">Preferred language</label>
                <select id="language" className="input" value={f.language} onChange={(e) => set("language", e.target.value)}>
                  {languages.map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
              </div>
              <label className="flex items-center gap-3 self-end pb-3">
                <input type="checkbox" className="h-5 w-5 accent-teal-600" checked={f.interpreter} onChange={(e) => set("interpreter", e.target.checked)} />
                <span>I&apos;d like a free interpreter</span>
              </label>
            </div>

            <div className="card grid gap-4">
              <div>
                <label htmlFor="gp" className="label">Your usual GP practice</label>
                <input id="gp" className="input" disabled={f.notEnrolled} value={f.gp} onChange={(e) => set("gp", e.target.value)} placeholder="Practice name and town" />
              </div>
              <label className="flex items-center gap-3">
                <input type="checkbox" className="h-5 w-5 accent-teal-600" checked={f.notEnrolled} onChange={(e) => set("notEnrolled", e.target.checked)} />
                <span>I&apos;m not enrolled with a GP (we can help you find one)</span>
              </label>
              <div>
                <label htmlFor="pharmacy" className="label">Preferred pharmacy (optional)</label>
                <input id="pharmacy" className="input" value={f.pharmacy} onChange={(e) => set("pharmacy", e.target.value)} placeholder="Search by name or suburb" />
              </div>
            </div>

            <fieldset className="card space-y-3">
              <legend className="px-1 text-lg font-semibold">AI-drafted notes</legend>
              <p className="text-ink-700">
                With your OK, AI drafts a summary of your answers for your clinician, and a
                plain-English visit summary for you. Your clinician checks and approves
                everything. AI never diagnoses or prescribes.{" "}
                <Link href="/ai-and-privacy" className="text-teal-700 underline" target="_blank">Learn more</Link>
              </p>
              <div className="flex flex-wrap gap-2">
                <Pill name="ai" checked={f.aiConsent === "yes"} onChange={() => set("aiConsent", "yes")} label="Yes, that's fine" />
                <Pill name="ai" checked={f.aiConsent === "no"} onChange={() => set("aiConsent", "no")} label="No, don't use AI" />
              </div>
              <p className="hint">Your care and price are the same either way. You can change this later.</p>
            </fieldset>

            {!f.notEnrolled && (
              <label className="card flex items-start gap-3">
                <input type="checkbox" className="mt-1 h-5 w-5 accent-teal-600" checked={f.gpShare} onChange={(e) => set("gpShare", e.target.checked)} />
                <span>
                  <strong>Send a summary to my GP.</strong>
                  <br />
                  <span className="text-ink-700">Helps your usual practice keep your records complete.</span>
                </span>
              </label>
            )}
          </>
        )}

        {step === 4 && priceOption && clinician && slot && (
          <>
            <h1 ref={headingRef} tabIndex={-1} className="text-3xl font-bold">Check and pay</h1>
            <div className="card divide-y divide-sand-200">
              <Row k="Patient" v={f.forWhom === "self" ? f.name : `${f.childName} (booked by ${f.name})`} />
              <Row k="Consult" v={`${priceOption.label}, ${priceOption.minutes} min`} />
              <Row k="Clinician" v={`${clinician.name}, ${clinician.role}`} />
              <Row k="When" v={`${formatDateTime(slot.start)} by ${slot.mode}`} />
              <Row k="Language" v={`${f.language}${f.interpreter ? " (interpreter requested)" : ""}`} />
              <Row k="AI-drafted notes" v={f.aiConsent === "yes" ? "Yes" : "No"} />
              <Row k="Summary to GP" v={f.notEnrolled ? "Not enrolled" : f.gpShare ? `Yes${f.gp ? ` — ${f.gp}` : ""}` : "No"} />
              <div className="flex items-center justify-between py-4">
                <span className="text-lg font-semibold">Total</span>
                <span className="text-right">
                  <span className="block text-3xl font-bold text-teal-800">{nzd(priceOption.priceNzd)}</span>
                  <span className="text-sm text-ink-500">incl. {nzd(priceOption.priceNzd - priceOption.priceNzd / 1.15)} GST · no booking fee</span>
                </span>
              </div>
            </div>

            <div className="card space-y-3">
              <h2 className="text-lg font-semibold">Payment</h2>
              <div className="rounded-xl border-2 border-dashed border-sand-200 bg-sand-50 p-6 text-center text-ink-500">
                Secure card payment will appear here.
                <br />
                <span className="text-sm">Prototype: no card details are collected and no payment is taken.</span>
              </div>
            </div>

            <label className="flex items-start gap-3">
              <input type="checkbox" className="mt-1 h-5 w-5 accent-teal-600" checked={f.agreeTerms} onChange={(e) => set("agreeTerms", e.target.checked)} />
              <span>
                I agree to the terms of service and privacy statement, and understand this service
                is not for emergencies.
              </span>
            </label>
          </>
        )}

        <div className="flex items-center justify-between gap-3 border-t border-sand-200 pt-6">
          {step > 0 ? (
            <button type="button" onClick={back} className="btn-ghost">← Back</button>
          ) : (
            <span />
          )}
          <button type="submit" className="btn-primary px-8" disabled={pending} aria-busy={pending}>
            {pending
              ? "Booking…"
              : step === 4 && priceOption
                ? `Pay ${nzd(priceOption.priceNzd)} and book`
                : "Continue"}
          </button>
        </div>
      </form>
    </div>
  );
}

function ChoiceCard({
  name,
  checked,
  onChange,
  title,
  description,
  aside,
}: {
  name: string;
  checked: boolean;
  onChange: () => void;
  title: string;
  description?: string;
  aside?: React.ReactNode;
}) {
  return (
    <label
      className={`flex cursor-pointer items-center gap-4 rounded-2xl border-2 bg-white p-4 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-kowhai-500 ${
        checked ? "border-teal-600 bg-teal-50" : "border-sand-200 hover:border-teal-600/50"
      }`}
    >
      <input type="radio" name={name} checked={checked} onChange={onChange} className="h-5 w-5 shrink-0 accent-teal-600" />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        {description && <span className="block text-sm text-ink-700">{description}</span>}
      </span>
      {aside && <span className="shrink-0">{aside}</span>}
    </label>
  );
}

function Pill({
  name,
  checked,
  onChange,
  label,
}: {
  name: string;
  checked: boolean;
  onChange: () => void;
  label: string;
}) {
  return (
    <label
      className={`cursor-pointer rounded-full border-2 px-4 py-2 font-medium transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-kowhai-500 ${
        checked ? "border-teal-600 bg-teal-600 text-white" : "border-sand-200 bg-white hover:border-teal-600/50"
      }`}
    >
      <input type="radio" name={name} checked={checked} onChange={onChange} className="sr-only" />
      {label}
    </label>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex flex-col gap-0.5 py-3 sm:flex-row sm:justify-between sm:gap-6">
      <span className="text-ink-500">{k}</span>
      <span className="font-medium sm:text-right">{v}</span>
    </div>
  );
}
