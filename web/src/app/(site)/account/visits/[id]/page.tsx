import { Suspense } from "react";
import { PageLoading } from "@/components/PageLoading";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import {
  canViewAppointment,
  getAppointment,
  getClinician,
  getPatientByEmail,
  getSignedInEmail,
  getVisitSummary,
} from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { audit } from "@/lib/audit";

// Behind the demo sign-in check, which runs in the browser, so this page can't render instantly.
export const instant = false;

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await connection(); // always render per request: this view writes an audit entry
  // Only the patient (or their parent/carer) may see this record. Unknown and
  // not-yours look the same, so record IDs can't be probed (test case DC-17).
  const email = await getSignedInEmail();
  const me = email ? await getPatientByEmail(email) : null;
  if (!me) notFound();
  if (!(await canViewAppointment(me.id, id))) {
    audit({ actorType: "patient", actorId: me.id, action: "visit_summary.access_denied", entityType: "visit_summary", entityId: id });
    notFound();
  }
  const [appt, summary] = await Promise.all([getAppointment(id), getVisitSummary(id)]);
  if (!appt || !summary) notFound();
  const clinician = await getClinician(summary.clinicianId);
  audit({ actorType: "patient", actorId: me.id, action: "visit_summary.viewed", entityType: "visit_summary", entityId: id });

  return (
    <div className="container-page max-w-3xl py-12">
      <Link href="/account" className="text-teal-700 hover:underline">← My account</Link>
      <p className="eyebrow mt-6">Visit summary</p>
      <h1 className="mt-2 text-3xl font-bold">{appt.reason}</h1>
      <p className="mt-2 text-ink-700">
        {appt.patientName} · {formatDateTime(summary.date)} · {clinician?.name}, {clinician?.role}
      </p>

      <section className="card mt-8">
        <h2 className="text-xl font-semibold">What we talked about</h2>
        <p className="mt-3 text-lg text-ink-900">{summary.plainEnglish}</p>
        <p className="mt-4 text-sm text-ink-500">
          ✓ Checked and approved by {clinician?.name}
          {appt.aiConsent ? " · First draft written with AI help" : ""}
        </p>
      </section>

      {summary.nextSteps.length > 0 && (
        <section className="card mt-6">
          <h2 className="text-xl font-semibold">What to do next</h2>
          <ul className="mt-3 space-y-2 text-lg">
            {summary.nextSteps.map((s) => (
              <li key={s} className="flex gap-3">
                <span aria-hidden className="text-teal-600">→</span>
                <span>{s}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {summary.prescription && (
        <section className="card mt-6">
          <h2 className="text-xl font-semibold">Prescription</h2>
          <ul className="mt-3 space-y-1">
            {summary.prescription.items.map((i) => (
              <li key={i} className="font-medium">{i}</li>
            ))}
          </ul>
          <dl className="mt-4 grid gap-3 text-ink-700 sm:grid-cols-2">
            <div>
              <dt className="text-sm text-ink-500">Sent to</dt>
              <dd>{summary.prescription.pharmacy}</dd>
            </div>
            <div>
              <dt className="text-sm text-ink-500">E-prescription reference</dt>
              <dd className="font-mono">{summary.prescription.reference}</dd>
            </div>
          </dl>
          <p className="hint mt-3">Take photo ID when you collect. Ask your pharmacist how to take your medicine.</p>
        </section>
      )}

      <section className="card mt-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold">Your GP</h2>
          <p className="text-ink-700">
            {summary.sentToGp ? `A copy was sent to ${summary.sentToGp}.` : appt.gpShareConsent ? "Not sent to your GP yet." : "Not sent to a GP (you chose not to share)."}
          </p>
        </div>
        <button type="button" className="btn-secondary py-2">Download PDF</button>
      </section>

      <div className="mt-8 rounded-2xl bg-alert-50 p-5 text-alert-700">
        Getting worse? Call Healthline on 0800 611 116, or 111 in an emergency.
      </div>
    </div>
  );
}

export default function VisitSummaryPage(props: PageProps<"/account/visits/[id]">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Content params={props.params} />
    </Suspense>
  );
}
