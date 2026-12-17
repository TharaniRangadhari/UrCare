"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Clinician } from "@/lib/types";
import { emptyFilters, filtersToQuery, searchOptions, type Filters } from "@/lib/clinician-search";
import { ClinicianSearchForm } from "@/components/ClinicianSearchForm";

const popularSpecialties = ["General practice", "Paediatrics", "Sexual health", "Dermatology", "Diabetes care"];
const popularCities = ["Auckland", "Wellington", "Christchurch"];

export function HomeSearch({
  clinicians,
  languages,
}: {
  clinicians: Clinician[];
  languages: string[];
}) {
  const router = useRouter();
  const [f, setF] = useState<Filters>(emptyFilters);
  const options = searchOptions(clinicians);
  const go = (filters: Filters) => {
    const qs = filtersToQuery(filters);
    router.push(qs ? `/doctors?${qs}` : "/doctors");
  };

  return (
    <div className="mt-8">
      <ClinicianSearchForm
        values={f}
        onChange={(patch) => setF((p) => ({ ...p, ...patch }))}
        onSubmit={() => go(f)}
        options={options}
        languages={languages}
        submitLabel="Search"
      />
      <div className="mt-5 flex flex-wrap items-center gap-2 text-sm">
        <span className="mr-1 font-semibold text-ink-700">Popular:</span>
        {popularSpecialties.map((s) => (
          <Link
            key={s}
            href={`/doctors?${filtersToQuery({ ...emptyFilters, q: s })}`}
            className="rounded-full border border-teal-600/30 bg-white px-3 py-1.5 font-medium text-teal-800 hover:bg-teal-50"
          >
            {s}
          </Link>
        ))}
        {popularCities.map((c) => (
          <Link
            key={c}
            href={`/doctors?${filtersToQuery({ ...emptyFilters, place: c })}`}
            className="rounded-full border border-sand-200 bg-white px-3 py-1.5 font-medium text-ink-700 hover:bg-sand-100"
          >
            📍 {c}
          </Link>
        ))}
        <Link href="/doctors" className="ml-1 font-semibold text-teal-700 underline underline-offset-2">
          Browse all {clinicians.length} clinicians →
        </Link>
      </div>
    </div>
  );
}
