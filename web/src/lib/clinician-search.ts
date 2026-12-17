// Clinician search logic shared by the home page search and the /doctors page.
// When the backend lands, the same Filters shape can be sent to the API.

import type { Clinician, PriceOption } from "./types";

export type Role = "all" | "GP" | "Nurse Practitioner";
export type Mode = "any" | "video" | "phone";
export type SortKey = "soonest" | "price" | "rating";

export interface Filters {
  q: string; // specialty or condition
  name: string; // doctor's name
  place: string; // suburb, city or region
  role: Role;
  lang: string; // "any" or a language
  mode: Mode;
}

export const emptyFilters: Filters = {
  q: "",
  name: "",
  place: "",
  role: "all",
  lang: "any",
  mode: "any",
};

// Lower-case and strip macrons/accents so "Otahuhu" matches "Ōtāhuhu".
export const norm = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

export function filterClinicians(clinicians: Clinician[], f: Filters) {
  const term = norm(f.q);
  const where = norm(f.place);
  // Each word of the name must match; ignore a "Dr" title.
  const nameWords = norm(f.name)
    .split(/\s+/)
    .filter((w) => w && !/^dr\.?$/.test(w));

  return clinicians.filter((c) => {
    if (f.role !== "all" && c.role !== f.role) return false;
    if (f.lang !== "any" && !c.languages.includes(f.lang)) return false;
    if (f.mode !== "any" && !c.modes.includes(f.mode)) return false;
    if (term && ![c.role, ...c.specialties, ...c.interests].some((v) => norm(v).includes(term)))
      return false;
    if (nameWords.length && !nameWords.every((w) => norm(c.name).includes(w))) return false;
    if (
      where &&
      ![c.location.suburb, c.location.city, c.location.region].some((v) => norm(v).includes(where))
    )
      return false;
    return true;
  });
}

export function priceForRole(prices: PriceOption[], role: string) {
  return prices.find((p) => p.clinicianRole === role)?.priceNzd ?? prices[0].priceNzd;
}

export function sortClinicians(list: Clinician[], sort: SortKey, prices: PriceOption[]) {
  return [...list].sort((a, b) => {
    if (sort === "price") return priceForRole(prices, a.role) - priceForRole(prices, b.role);
    if (sort === "rating") return b.rating - a.rating;
    return a.nextAvailable.localeCompare(b.nextAvailable);
  });
}

export function searchOptions(clinicians: Clinician[]) {
  const uniq = (xs: string[]) => [...new Set(xs)].sort();
  return {
    specialties: uniq(clinicians.flatMap((c) => [...c.specialties, ...c.interests])),
    names: uniq(clinicians.map((c) => c.name)),
    places: uniq(
      clinicians.flatMap((c) => [c.location.suburb, c.location.city, c.location.region]),
    ),
  };
}

export function filtersToQuery(f: Filters) {
  const p = new URLSearchParams();
  if (f.q) p.set("q", f.q);
  if (f.name) p.set("name", f.name);
  if (f.place) p.set("place", f.place);
  if (f.role !== "all") p.set("role", f.role);
  if (f.lang !== "any") p.set("lang", f.lang);
  if (f.mode !== "any") p.set("mode", f.mode);
  return p.toString();
}

type Raw = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export function filtersFromQuery(raw: Raw): Filters {
  const role = one(raw.role);
  const mode = one(raw.mode);
  return {
    q: one(raw.q),
    name: one(raw.name),
    place: one(raw.place),
    role: role === "GP" || role === "Nurse Practitioner" ? role : "all",
    lang: one(raw.lang) || "any",
    mode: mode === "video" || mode === "phone" ? mode : "any",
  };
}

export const isFiltered = (f: Filters) =>
  !!(f.q || f.name || f.place || f.role !== "all" || f.lang !== "any" || f.mode !== "any");
