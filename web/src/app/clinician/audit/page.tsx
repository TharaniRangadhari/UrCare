import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getAuditLog } from "@/lib/api";
import { PageLoading } from "@/components/PageLoading";

// Behind the demo sign-in check, which runs in the browser, so this page can't render instantly.
export const instant = false;

export const metadata: Metadata = { title: "Audit log" };

const fmt = new Intl.DateTimeFormat("en-NZ", {
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  second: "2-digit",
  timeZone: "Pacific/Auckland",
});

const tone = (action: string) =>
  action.includes("denied") || action.includes("blocked")
    ? "bg-alert-50 text-alert-700"
    : action.includes("viewed")
      ? "bg-sand-100 text-ink-700"
      : "bg-teal-50 text-teal-800";

async function Entries() {
  const rows = await getAuditLog(200);
  if (!rows.length) return <p className="card mt-6 text-ink-700">Nothing recorded yet.</p>;
  return (
    <div className="card mt-6 overflow-x-auto p-0">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead className="border-b border-sand-200 bg-sand-100 text-ink-700">
          <tr>
            <th className="px-4 py-3 font-semibold">When (NZ)</th>
            <th className="px-4 py-3 font-semibold">Who</th>
            <th className="px-4 py-3 font-semibold">Action</th>
            <th className="px-4 py-3 font-semibold">Record</th>
            <th className="px-4 py-3 font-semibold">Detail</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-sand-200">
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="whitespace-nowrap px-4 py-3 text-ink-700">{fmt.format(new Date(r.at))}</td>
              <td className="px-4 py-3">
                <span className="capitalize">{r.actorType}</span>
                <span className="block font-mono text-xs text-ink-500">{r.actorId}</span>
              </td>
              <td className="px-4 py-3">
                <span className={`badge ${tone(r.action)} font-mono text-xs`}>{r.action}</span>
              </td>
              <td className="px-4 py-3 font-mono text-xs">
                {r.entityType === "appointment" || r.entityType === "intake" || r.entityType === "visit_summary" ? (
                  <Link href={`/clinician/consults/${r.entityId}`} className="text-teal-700 hover:underline">
                    {r.entityType}/{r.entityId}
                  </Link>
                ) : (
                  `${r.entityType}/${r.entityId}`
                )}
              </td>
              <td className="px-4 py-3 text-ink-700">{r.detail}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function AuditPage() {
  return (
    <div className="container-page py-10">
      <Link href="/clinician" className="text-teal-700 hover:underline">← Queue</Link>
      <h1 className="mt-4 text-3xl font-bold">Audit log</h1>
      <p className="mt-2 max-w-2xl text-ink-700">
        Every view and change of patient information, newest first. Entries can&apos;t be edited or
        deleted from the app. Details never include symptoms, notes or doses.
      </p>
      <Suspense fallback={<PageLoading />}>
        <Entries />
      </Suspense>
    </div>
  );
}
