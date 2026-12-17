"use client";

import { useEffect, useMemo, useState } from "react";
import type { Clinician, PriceOption, Slot } from "@/lib/types";
import {
  emptyFilters,
  filterClinicians,
  filtersToQuery,
  isFiltered,
  priceForRole,
  searchOptions,
  sortClinicians,
  type Filters,
  type SortKey,
} from "@/lib/clinician-search";
import { ClinicianSearchForm } from "@/components/ClinicianSearchForm";
import { DoctorProfileCard } from "@/components/DoctorProfileCard";

const chipLabels: Record<keyof Filters, (v: string) => string> = {
  q: (v) => `Specialty: ${v}`,
  name: (v) => `Name: ${v}`,
  place: (v) => `📍 ${v}`,
  role: (v) => v,
  lang: (v) => `Speaks ${v}`,
  mode: (v) => (v === "video" ? "Video" : "Phone"),
};

export function DoctorsBrowser({
  clinicians,
  prices,
  slots,
  languages,
  initial,
}: {
  clinicians: Clinician[];
  prices: PriceOption[];
  slots: Slot[];
  languages: string[];
  initial: Filters;
}) {
  const [f, setF] = useState<Filters>(initial);
  const [sort, setSort] = useState<SortKey>("soonest");
  const options = useMemo(() => searchOptions(clinicians), [clinicians]);

  // Keep the URL in step so results can be shared or bookmarked.
  useEffect(() => {
    const qs = filtersToQuery(f);
    window.history.replaceState(null, "", qs ? `/doctors?${qs}` : "/doctors");
  }, [f]);

  const results = useMemo(
    () => sortClinicians(filterClinicians(clinicians, f), sort, prices),
    [clinicians, f, sort, prices],
  );

  const activeChips = (Object.keys(f) as (keyof Filters)[]).filter(
    (k) => f[k] !== emptyFilters[k],
  );

  return (
    <>
      <div className="-mt-16 relative z-10">
        <ClinicianSearchForm
          values={f}
          onChange={(patch) => setF((p) => ({ ...p, ...patch }))}
          options={options}
          languages={languages}
        />
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="mr-2 text-lg" aria-live="polite">
            <span className="font-bold">{results.length}</span>{" "}
            <span className="text-ink-700">
              clinician{results.length === 1 ? "" : "s"} {isFiltered(f) ? "match" : "available"}
            </span>
          </h2>
          {activeChips.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setF((p) => ({ ...p, [k]: emptyFilters[k] }))}
              className="badge border border-teal-600/30 bg-teal-50 py-1 text-teal-800 hover:bg-teal-100"
              aria-label={`Remove filter ${chipLabels[k](f[k])}`}
            >
              {chipLabels[k](f[k])} <span aria-hidden>✕</span>
            </button>
          ))}
          {activeChips.length > 1 && (
            <button type="button" className="text-sm font-semibold text-teal-700 underline" onClick={() => setF(emptyFilters)}>
              Clear all
            </button>
          )}
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="sort" className="text-sm font-semibold text-ink-700">Sort by</label>
          <select
            id="sort"
            className="rounded-full border-2 border-sand-200 bg-white px-4 py-2 font-medium focus:border-teal-600 focus:outline-none"
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
          >
            <option value="soonest">Soonest available</option>
            <option value="price">Lowest price</option>
            <option value="rating">Highest rated</option>
          </select>
        </div>
      </div>

      {results.length === 0 ? (
        <div className="card mt-6 flex flex-col items-center py-14 text-center">
          <p className="text-5xl" aria-hidden>🔍</p>
          <p className="mt-4 text-xl font-semibold">No clinicians match that search</p>
          <p className="mt-2 max-w-md text-ink-700">
            Try a nearby city or a broader specialty. All consults are online, so you can see any
            clinician wherever you live.
          </p>
          <button type="button" className="btn-primary mt-6" onClick={() => setF(emptyFilters)}>
            Show all clinicians
          </button>
        </div>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          {results.map((c) => (
            <DoctorProfileCard
              key={c.id}
              c={c}
              price={priceForRole(prices, c.role)}
              nextSlots={slots.filter((s) => s.clinicianId === c.id).slice(0, 4)}
              tone={clinicians.indexOf(c)}
            />
          ))}
        </div>
      )}
    </>
  );
}
