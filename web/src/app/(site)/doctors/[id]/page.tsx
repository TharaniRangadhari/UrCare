import { Suspense } from "react";
import { PageLoading } from "@/components/PageLoading";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getClinician, getPriceOptions, getSlots } from "@/lib/api";
import { formatDay, formatTime, initials, nzd } from "@/lib/format";
import { Avatar } from "@/components/Avatar";
import { RegistrationBadge } from "@/components/RegistrationBadge";

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = await getClinician(id);
  if (!c) notFound();
  const [prices, slots] = await Promise.all([getPriceOptions(), getSlots(id)]);
  const relevant = prices.filter((p) => p.clinicianRole === c.role || p.clinicianRole === "Any");

  const byDay = slots.reduce<Record<string, typeof slots>>((acc, s) => {
    const k = formatDay(s.start);
    (acc[k] ??= []).push(s);
    return acc;
  }, {});

  return (
    <div className="container-page py-12">
      <Link href="/doctors" className="text-teal-700 hover:underline">← All clinicians</Link>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <div className="card flex flex-col gap-5 sm:flex-row sm:items-center">
            <Avatar label={initials(c.name)} size="lg" />
            <div>
              <h1 className="text-3xl font-bold">{c.name}</h1>
              <p className="text-lg text-ink-700">{c.role}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <RegistrationBadge c={c} />
                <span className="badge bg-sand-100 text-ink-700">★ {c.rating} ({c.reviews} reviews)</span>
              </div>
            </div>
          </div>

          <div className="card space-y-4">
            <h2 className="text-xl font-semibold">About</h2>
            <p className="text-ink-700">{c.bio}</p>
            <dl className="grid gap-3 sm:grid-cols-2">
              <div>
                <dt className="font-semibold">Languages</dt>
                <dd className="text-ink-700">{c.languages.join(", ")}</dd>
              </div>
              <div>
                <dt className="font-semibold">Special interests</dt>
                <dd className="text-ink-700">{c.interests.join(", ")}</dd>
              </div>
              <div>
                <dt className="font-semibold">Registration</dt>
                <dd className="text-ink-700">
                  {c.council}, no. {c.registrationNumber}
                </dd>
              </div>
              <div>
                <dt className="font-semibold">Consults by</dt>
                <dd className="capitalize text-ink-700">{c.modes.join(", ")}</dd>
              </div>
            </dl>
          </div>

          <div className="card">
            <h2 className="text-xl font-semibold">Available times</h2>
            <p className="hint mt-1">All times are NZ time.</p>
            <div className="mt-5 space-y-5">
              {Object.entries(byDay).map(([day, daySlots]) => (
                <div key={day}>
                  <h3 className="mb-2 font-semibold">{day}</h3>
                  <div className="flex flex-wrap gap-2">
                    {daySlots.map((s) => (
                      <Link
                        key={s.id}
                        href={`/book?clinician=${c.id}&slot=${s.id}`}
                        className="rounded-xl border-2 border-sand-200 bg-white px-4 py-2 font-medium hover:border-teal-600 hover:bg-teal-50"
                      >
                        {formatTime(s.start)}{" "}
                        <span className="text-sm text-ink-500">· {s.mode}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="card space-y-4">
            <h2 className="text-xl font-semibold">Price</h2>
            <ul className="divide-y divide-sand-200">
              {relevant.map((p) => (
                <li key={p.id} className="flex items-center justify-between py-3">
                  <div>
                    <p className="font-medium">{p.label}</p>
                    <p className="text-sm text-ink-500">{p.minutes} min</p>
                  </div>
                  <p className="text-lg font-bold text-teal-800">{nzd(p.priceNzd)}</p>
                </li>
              ))}
            </ul>
            <p className="hint">GST inclusive. Same price at checkout — no booking fee.</p>
            <Link href={`/book?clinician=${c.id}`} className="btn-primary w-full">
              Book with {c.name.split(" ").slice(0, 2).join(" ")}
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}

export default function ClinicianPage(props: PageProps<"/doctors/[id]">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Content params={props.params} />
    </Suspense>
  );
}
