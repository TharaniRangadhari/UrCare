import type { Metadata } from "next";
import Link from "next/link";
import {
  getAppointmentsFor,
  getClinicians,
  getPatientByEmail,
  getPriceOptions,
  getSignedInEmail,
} from "@/lib/api";
import { formatDateTime, nzd } from "@/lib/format";
import { ConsentToggles } from "./ConsentToggles";
import { CancelButton } from "./CancelButton";
import { AccountFirstName, SignOutButton } from "@/components/auth";

// Behind the demo sign-in check, which runs in the browser, so this page can't render instantly.
export const instant = false;

export const metadata: Metadata = { title: "My account" };

export default async function AccountPage() {
  const email = await getSignedInEmail();
  const [patient, clinicians, prices] = await Promise.all([
    email ? getPatientByEmail(email) : null,
    getClinicians(),
    getPriceOptions(),
  ]);
  const appts = patient ? await getAppointmentsFor(patient.id) : [];
  // Signed in but never booked: no patient record yet.
  const profile = patient ?? {
    id: "",
    name: "",
    email: email ?? "",
    phone: "",
    enrolledGp: "Not set yet",
    consents: { aiConsent: false, gpShareConsent: true, smsReminders: true },
    dependants: [] as { id: string; name: string; age: number }[],
  };
  const name = (id: string) => clinicians.find((c) => c.id === id)?.name ?? "Clinician";
  const price = (id: string) => prices.find((p) => p.id === id);
  const upcoming = appts.filter((a) => ["upcoming", "waiting", "in-progress"].includes(a.status));
  const past = appts.filter((a) => a.status === "completed" || a.status === "cancelled").reverse(); // newest first

  return (
    <div className="container-page py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">My account</p>
          <h1 className="mt-2 text-4xl font-bold">
            Kia ora, <AccountFirstName fallback={profile.name.split(" ")[0] || "there"} />
          </h1>
        </div>
        <SignOutButton className="btn-secondary py-2" />
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-8">
          <section>
            <h2 className="text-2xl font-semibold">Upcoming</h2>
            {upcoming.length === 0 ? (
              <div className="card mt-4 text-ink-700">
                No upcoming consults. <Link href="/book" className="text-teal-700 underline">Book one</Link>
              </div>
            ) : (
              upcoming.map((a) => (
                <div key={a.id} className="card mt-4 border-2 border-teal-600">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold uppercase tracking-wide text-teal-700">
                        {formatDateTime(a.start)} · {a.mode}
                      </p>
                      <h3 className="mt-1 text-xl font-semibold">{name(a.clinicianId)}</h3>
                      <p className="text-ink-700">{a.reason}</p>
                      <p className="mt-1 text-sm text-ink-500">
                        {price(a.priceOptionId)?.label} · {nzd(a.priceNzd ?? price(a.priceOptionId)?.priceNzd ?? 0)}
                      </p>
                    </div>
                    <div className="flex flex-col gap-2">
                      <Link href={`/consult/${a.id}`} className="btn-primary">Join waiting room</Link>
                      {a.status === "upcoming" && (
                        <div className="flex gap-2">
                          <Link href={`/account/appointments/${a.id}/reschedule`} className="btn-ghost flex-1 py-2 text-sm">
                            Reschedule
                          </Link>
                          <CancelButton appointmentId={a.id} when={formatDateTime(a.start)} />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </section>

          <section>
            <h2 className="text-2xl font-semibold">Past consults</h2>
            {past.length === 0 && <p className="card mt-4 text-ink-700">No past consults yet.</p>}
            <ul className="mt-4 space-y-3">
              {past.map((a) => (
                <li key={a.id} className={`card flex flex-wrap items-center justify-between gap-4 ${a.status === "cancelled" ? "opacity-75" : ""}`}>
                  <div>
                    <p className="text-sm text-ink-500">
                      {formatDateTime(a.start)}
                      {a.status === "cancelled" && <span className="badge ml-2 bg-sand-100 text-ink-700">Cancelled</span>}
                    </p>
                    <p className="font-semibold">
                      {a.patientName} with {name(a.clinicianId)}
                    </p>
                    <p className="text-ink-700">{a.reason}</p>
                  </div>
                  {a.status === "completed" &&
                    (a.summaryReady ? (
                      <Link href={`/account/visits/${a.id}`} className="btn-secondary py-2">View summary</Link>
                    ) : (
                      <span className="text-sm text-ink-500">Summary being prepared</span>
                    ))}
                </li>
              ))}
            </ul>
          </section>
        </div>

        <aside className="space-y-6">
          <section className="card">
            <h2 className="text-lg font-semibold">My details</h2>
            <dl className="mt-3 space-y-2 text-ink-700">
              <div><dt className="text-sm text-ink-500">Name</dt><dd>{(profile.name || "—")}</dd></div>
              <div><dt className="text-sm text-ink-500">Email</dt><dd>{profile.email}</dd></div>
              <div><dt className="text-sm text-ink-500">Usual GP</dt><dd>{profile.enrolledGp}</dd></div>
            </dl>
          </section>
          <section className="card">
            <h2 className="text-lg font-semibold">Family</h2>
            <ul className="mt-3 space-y-2">
              {profile.dependants.map((d) => (
                <li key={d.id} className="flex justify-between text-ink-700">
                  <span>{d.name}</span>
                  <span className="text-ink-500">{d.age} yrs</span>
                </li>
              ))}
            </ul>
            <button type="button" className="btn-ghost mt-3 px-0">+ Add a child</button>
          </section>
          <ConsentToggles initial={profile.consents} enabled={!!patient} />
          <section className="card text-sm text-ink-700">
            <h2 className="text-lg font-semibold text-ink-900">Your information</h2>
            <p className="mt-2">You can ask to see, correct or download your health information.</p>
            <div className="mt-3 flex flex-col gap-2">
              <button type="button" className="btn-secondary py-2 text-sm">Request my records</button>
              <button type="button" className="btn-ghost py-2 text-sm">Request a correction</button>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
