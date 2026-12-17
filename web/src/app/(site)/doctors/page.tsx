import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getClinicians, getPriceOptions, getSlots } from "@/lib/api";
import { filtersFromQuery } from "@/lib/clinician-search";
import { supportedLanguages } from "@/lib/languages";
import { PageLoading } from "@/components/PageLoading";
import { DoctorsBrowser } from "./DoctorsBrowser";

export const metadata: Metadata = { title: "Find a clinician" };

async function Results({ searchParams }: { searchParams: PageProps<"/doctors">["searchParams"] }) {
  const [raw, clinicians, prices, slots] = await Promise.all([
    searchParams,
    getClinicians(),
    getPriceOptions(),
    getSlots(),
  ]);
  return (
    <DoctorsBrowser
      clinicians={clinicians}
      prices={prices}
      slots={[...slots].sort((a, b) => a.start.localeCompare(b.start))}
      languages={supportedLanguages}
      initial={filtersFromQuery(raw)}
    />
  );
}

export default async function DoctorsPage(props: PageProps<"/doctors">) {
  const clinicians = await getClinicians();
  const cities = new Set(clinicians.map((c) => c.location.city)).size;
  const languages = new Set(clinicians.flatMap((c) => c.languages)).size;

  return (
    <>
      {/* Hero */}
      <section className="bg-gradient-to-br from-teal-800 to-teal-700 text-white">
        <div className="container-page pb-28 pt-14">
          <p className="text-sm font-semibold uppercase tracking-wider text-kowhai-300">Our clinicians</p>
          <h1 className="mt-3 max-w-3xl text-4xl font-bold leading-tight sm:text-5xl">
            Find the right clinician for you
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-teal-50">
            NZ-registered GPs and nurse practitioners, checked against the Medical Council or
            Nursing Council register. Compare specialties, languages, location and the next free
            time — prices include GST.
          </p>
          <dl className="mt-8 flex flex-wrap gap-3">
            {[
              [clinicians.length, "registered clinicians"],
              [languages, "languages spoken"],
              [cities, "towns and cities"],
              ["Free", "interpreter on request"],
            ].map(([v, l]) => (
              <div key={String(l)} className="rounded-2xl bg-white/10 px-5 py-3 backdrop-blur">
                <dt className="sr-only">{l}</dt>
                <dd>
                  <span className="text-2xl font-bold text-white">{v}</span>{" "}
                  <span className="text-teal-50">{l}</span>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <div className="container-page">
        <Suspense fallback={<PageLoading />}>
          <Results searchParams={props.searchParams} />
        </Suspense>

        {/* Trust strip */}
        <section className="mt-16 grid gap-6 rounded-3xl bg-sand-100 p-8 md:grid-cols-3 md:p-10">
          {[
            ["✓", "Registration checked", "Every clinician is checked against their council's public register before they see patients."],
            ["🇳🇿", "Practising in New Zealand", "All clinicians are registered to practise in NZ and follow NZ clinical standards."],
            ["↺", "Joined-up care", "With your OK, your clinician sends a summary to your own GP after the consult."],
          ].map(([icon, t, d]) => (
            <div key={t}>
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-teal-700 text-lg text-white" aria-hidden>
                {icon}
              </span>
              <h2 className="mt-3 text-lg font-semibold">{t}</h2>
              <p className="mt-1 text-ink-700">{d}</p>
            </div>
          ))}
        </section>

        <p className="mt-8 text-center text-ink-700">
          Not sure who to choose?{" "}
          <Link href="/book" className="font-semibold text-teal-700 underline underline-offset-2">
            Start booking and pick the soonest time
          </Link>
        </p>
      </div>
    </>
  );
}
