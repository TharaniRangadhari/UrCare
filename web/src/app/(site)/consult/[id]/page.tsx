import { Suspense } from "react";
import { PageLoading } from "@/components/PageLoading";
import { notFound } from "next/navigation";
import { getAppointment, getClinician } from "@/lib/api";
import { ConsultRoom } from "./ConsultRoom";

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const appt = await getAppointment(id);
  if (!appt) notFound();
  const clinician = await getClinician(appt.clinicianId);
  if (!clinician) notFound();
  return <ConsultRoom appt={appt} clinician={clinician} />;
}

export default function ConsultPage(props: PageProps<"/consult/[id]">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Content params={props.params} />
    </Suspense>
  );
}
