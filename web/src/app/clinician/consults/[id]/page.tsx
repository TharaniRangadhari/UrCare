import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { PageLoading } from "@/components/PageLoading";
import { getAppointment, getIntake } from "@/lib/api";
import { getClinicalRecord, logRecordViewed } from "@/lib/clinician";
import { Workspace } from "./Workspace";

// Behind the demo sign-in check, which runs in the browser, so this page can't render instantly.
export const instant = false;

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await connection(); // always render per request: this view writes an audit entry
  const [appt, intake] = await Promise.all([getAppointment(id), getIntake(id)]);
  const record = getClinicalRecord(id);
  if (!appt || !intake || !record) notFound();
  logRecordViewed(id);
  return <Workspace appt={appt} intake={intake} record={record} />;
}

export default function ClinicianConsultPage(props: PageProps<"/clinician/consults/[id]">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Content params={props.params} />
    </Suspense>
  );
}
