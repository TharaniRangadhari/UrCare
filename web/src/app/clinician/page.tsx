import type { Metadata } from "next";
import Link from "next/link";
import { getClinicianQueue, getPriceOptions } from "@/lib/api";
import { formatTime } from "@/lib/format";

// Behind the demo sign-in check, which runs in the browser, so this page can't render instantly.
export const instant = false;

export const metadata: Metadata = { title: "Clinician queue" };

export default async function ClinicianQueuePage() {
  const [queue, prices] = await Promise.all([getClinicianQueue(), getPriceOptions()]);
  const waiting = queue.filter((q) => q.status === "waiting").length;

  return (
    <div className="container-page py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Today</p>
          <h1 className="mt-1 text-3xl font-bold">Your queue</h1>
        </div>
        <div className="flex gap-3">
          <Stat label="Waiting now" value={waiting} highlight />
          <Stat label="Booked today" value={queue.length} />
          <Stat label="Avg wait" value="4 min" />
        </div>
      </div>

      <div className="card mt-8 overflow-x-auto p-0">
        <table className="w-full min-w-[720px] text-left">
          <thead className="border-b border-sand-200 bg-sand-100 text-sm text-ink-700">
            <tr>
              <th className="px-5 py-3 font-semibold">Time</th>
              <th className="px-5 py-3 font-semibold">Patient</th>
              <th className="px-5 py-3 font-semibold">Reason</th>
              <th className="px-5 py-3 font-semibold">Type</th>
              <th className="px-5 py-3 font-semibold">Flags</th>
              <th className="px-5 py-3"><span className="sr-only">Action</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sand-200">
            {queue.map((a) => (
              <tr key={a.id} className={a.status === "waiting" ? "bg-teal-50" : ""}>
                <td className="px-5 py-4 font-medium">
                  {formatTime(a.start)}
                  {a.status === "waiting" && (
                    <span className="mt-1 block text-sm font-semibold text-teal-700">
                      Waiting {a.waitingMinutes} min
                    </span>
                  )}
                </td>
                <td className="px-5 py-4">{a.patientName}</td>
                <td className="px-5 py-4 text-ink-700">{a.reason}</td>
                <td className="px-5 py-4 text-sm">
                  <span className="capitalize">{a.mode}</span>
                  <br />
                  <span className="text-ink-500">{prices.find((p) => p.id === a.priceOptionId)?.label}</span>
                </td>
                <td className="px-5 py-4">
                  <div className="flex flex-wrap gap-1">
                    {a.interpreter && <span className="badge bg-kowhai-300/50 text-ink-900">{a.language} interpreter</span>}
                    {!a.aiConsent && <span className="badge bg-sand-100 text-ink-700">No AI</span>}
                    {a.gpShareConsent && <span className="badge bg-teal-50 text-teal-800">GP copy</span>}
                  </div>
                </td>
                <td className="px-5 py-4 text-right">
                  <Link href={`/clinician/consults/${a.id}`} className={a.status === "waiting" ? "btn-primary py-2" : "btn-secondary py-2"}>
                    {a.status === "waiting" ? "Start" : "Review"}
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Stat({ label, value, highlight }: { label: string; value: string | number; highlight?: boolean }) {
  return (
    <div className={`rounded-2xl px-5 py-3 ${highlight ? "bg-teal-700 text-white" : "border border-sand-200 bg-white"}`}>
      <p className={`text-sm ${highlight ? "text-teal-50" : "text-ink-500"}`}>{label}</p>
      <p className="text-2xl font-bold">{value}</p>
    </div>
  );
}
