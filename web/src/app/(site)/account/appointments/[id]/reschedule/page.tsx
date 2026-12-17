import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  canViewAppointment,
  getAppointment,
  getClinician,
  getPatientByEmail,
  getSignedInEmail,
  getSlots,
} from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { PageLoading } from "@/components/PageLoading";
import { ReschedulePicker } from "./ReschedulePicker";

// Behind the demo sign-in check, which runs in the browser, so this page can't render instantly.
export const instant = false;

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const email = await getSignedInEmail();
  const me = email ? await getPatientByEmail(email) : null;
  if (!me || !(await canViewAppointment(me.id, id))) notFound();
  const appt = await getAppointment(id);
  if (!appt) notFound();
  const [clinician, slots] = await Promise.all([getClinician(appt.clinicianId), getSlots(appt.clinicianId)]);

  return (
    <div className="container-page max-w-3xl py-12">
      <Link href="/account" className="text-teal-700 hover:underline">← My account</Link>
      <p className="eyebrow mt-6">Reschedule</p>
      <h1 className="mt-2 text-3xl font-bold">Choose a new time with {clinician?.name}</h1>
      <p className="mt-2 text-ink-700">
        Currently: <strong>{formatDateTime(appt.start)}</strong> by {appt.mode} · {appt.reason}
      </p>
      {appt.status !== "upcoming" ? (
        <p className="card mt-8 text-ink-700">This appointment can no longer be changed.</p>
      ) : (
        <ReschedulePicker appointmentId={appt.id} slots={slots} />
      )}
    </div>
  );
}

export default function ReschedulePage(props: PageProps<"/account/appointments/[id]/reschedule">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Content params={props.params} />
    </Suspense>
  );
}
