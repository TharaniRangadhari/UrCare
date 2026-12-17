"use client";

import { useState } from "react";
import type { Filters } from "@/lib/clinician-search";

export function ClinicianSearchForm({
  values,
  onChange,
  onSubmit,
  options,
  languages,
  submitLabel = "Search",
}: {
  values: Filters;
  onChange: (patch: Partial<Filters>) => void;
  onSubmit?: () => void;
  options: { specialties: string[]; names: string[]; places: string[] };
  languages: string[];
  submitLabel?: string;
}) {
  const extraActive = values.role !== "all" || values.lang !== "any" || values.mode !== "any";
  const [showMore, setShowMore] = useState(extraActive);

  return (
    <form
      role="search"
      aria-label="Find a clinician"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit?.();
      }}
      className="card p-5 shadow-lg sm:p-6"
    >
      <div
        className={`grid gap-4 md:grid-cols-2 md:items-end ${
          onSubmit ? "lg:grid-cols-[1.2fr_1fr_1fr_auto_auto]" : "lg:grid-cols-[1.2fr_1fr_1fr_auto]"
        }`}
      >
        <div>
          <label htmlFor="q" className="label">Specialty or condition</label>
          <input
            id="q"
            className="input"
            list="specialty-options"
            autoComplete="off"
            placeholder="e.g. Paediatrics, skin, asthma"
            value={values.q}
            onChange={(e) => onChange({ q: e.target.value })}
          />
          <datalist id="specialty-options">
            {options.specialties.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </div>
        <div>
          <label htmlFor="doctor-name" className="label">Doctor&apos;s name</label>
          <input
            id="doctor-name"
            className="input"
            list="name-options"
            autoComplete="off"
            placeholder="e.g. Dr Aroha Ngata"
            value={values.name}
            onChange={(e) => onChange({ name: e.target.value })}
          />
          <datalist id="name-options">
            {options.names.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
        </div>
        <div>
          <label htmlFor="place" className="label">Suburb or city</label>
          <input
            id="place"
            className="input"
            list="place-options"
            autoComplete="off"
            placeholder="e.g. Riccarton, Wellington"
            value={values.place}
            onChange={(e) => onChange({ place: e.target.value })}
          />
          <datalist id="place-options">
            {options.places.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </div>
        <button
          type="button"
          className="btn-ghost justify-start px-2 lg:justify-center"
          aria-expanded={showMore}
          aria-controls="more-filters"
          onClick={() => setShowMore((s) => !s)}
        >
          {showMore ? "Fewer filters" : "More filters"}
        </button>
        {onSubmit && (
          <button type="submit" className="btn-primary px-8">
            {submitLabel}
          </button>
        )}
      </div>

      {showMore && (
        <div id="more-filters" className="mt-4 grid gap-4 border-t border-sand-200 pt-4 md:grid-cols-3">
          <div>
            <label htmlFor="role" className="label">Clinician type</label>
            <select
              id="role"
              className="input"
              value={values.role}
              onChange={(e) => onChange({ role: e.target.value as Filters["role"] })}
            >
              <option value="all">Any</option>
              <option value="GP">GP (doctor)</option>
              <option value="Nurse Practitioner">Nurse practitioner</option>
            </select>
          </div>
          <div>
            <label htmlFor="lang" className="label">Language</label>
            <select id="lang" className="input" value={values.lang} onChange={(e) => onChange({ lang: e.target.value })}>
              <option value="any">Any language</option>
              {languages.map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="mode" className="label">Consult by</label>
            <select
              id="mode"
              className="input"
              value={values.mode}
              onChange={(e) => onChange({ mode: e.target.value as Filters["mode"] })}
            >
              <option value="any">Video or phone</option>
              <option value="video">Video</option>
              <option value="phone">Phone</option>
            </select>
          </div>
        </div>
      )}
    </form>
  );
}
