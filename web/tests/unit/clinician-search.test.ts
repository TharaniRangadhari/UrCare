import { describe, expect, it } from "vitest";
import {
  emptyFilters,
  filterClinicians,
  filtersFromQuery,
  filtersToQuery,
  isFiltered,
  norm,
  priceForRole,
  searchOptions,
  sortClinicians,
} from "@/lib/clinician-search";
import { getClinicians, getPriceOptions } from "@/lib/api";

const names = (list: { name: string }[]) => list.map((c) => c.name).sort();

describe("Clinician search (src/lib/clinician-search.ts)", () => {
  it("UT-SRC-01 norm() lower-cases and strips macrons", () => {
    expect(norm("  Ōtāhuhu ")).toBe("otahuhu");
  });

  it("UT-SRC-02 suburb search works without macrons", async () => {
    const all = await getClinicians();
    expect(names(filterClinicians(all, { ...emptyFilters, place: "otahuhu" }))).toEqual(["Dr Sione Taufa"]);
  });

  it("UT-SRC-03 city search also matches the region (Porirua is in Wellington)", async () => {
    const all = await getClinicians();
    expect(names(filterClinicians(all, { ...emptyFilters, place: "Wellington" }))).toEqual([
      "Dr Leilani Faleolo",
      "Dr Priya Raman",
    ]);
  });

  it("UT-SRC-04 specialty search", async () => {
    const all = await getClinicians();
    expect(names(filterClinicians(all, { ...emptyFilters, q: "sexual health" }))).toEqual([
      "Dr Leilani Faleolo",
      "Mei Chen",
    ]);
  });

  it("UT-SRC-05 specialty search does not match names", async () => {
    const all = await getClinicians();
    expect(filterClinicians(all, { ...emptyFilters, q: "Ngata" })).toHaveLength(0);
  });

  it.each(["Dr Ngata", "aroha", "Ngata Aroha", "dr. aroha ngata"])(
    "UT-SRC-06 name search '%s' finds Dr Aroha Ngata",
    async (name) => {
      const all = await getClinicians();
      expect(names(filterClinicians(all, { ...emptyFilters, name }))).toEqual(["Dr Aroha Ngata"]);
    },
  );

  it("UT-SRC-07 filters by clinician type, language and consult mode", async () => {
    const all = await getClinicians();
    expect(names(filterClinicians(all, { ...emptyFilters, role: "Nurse Practitioner" }))).toEqual([
      "Mei Chen",
      "Tom Walker",
    ]);
    expect(names(filterClinicians(all, { ...emptyFilters, lang: "Tongan" }))).toEqual(["Dr Sione Taufa"]);
    expect(filterClinicians(all, { ...emptyFilters, mode: "phone" }).every((c) => c.modes.includes("phone"))).toBe(
      true,
    );
  });

  it("UT-SRC-08 filters combine (AND)", async () => {
    const all = await getClinicians();
    expect(filterClinicians(all, { ...emptyFilters, q: "paediatrics", place: "Auckland" })).toHaveLength(0);
    expect(names(filterClinicians(all, { ...emptyFilters, q: "paediatrics", place: "Wellington" }))).toEqual([
      "Dr Priya Raman",
    ]);
  });

  it("UT-SRC-09 sorts by price, rating and soonest", async () => {
    const [all, prices] = await Promise.all([getClinicians(), getPriceOptions()]);
    const byPrice = sortClinicians(all, "price", prices);
    expect(priceForRole(prices, byPrice[0].role)).toBeLessThanOrEqual(priceForRole(prices, byPrice.at(-1)!.role));
    const byRating = sortClinicians(all, "rating", prices);
    expect(byRating[0].rating).toBeGreaterThanOrEqual(byRating.at(-1)!.rating);
    const soonest = sortClinicians(all, "soonest", prices);
    expect(soonest[0].nextAvailable <= soonest.at(-1)!.nextAvailable).toBe(true);
  });

  it("UT-SRC-10 filters survive a round trip through the URL", () => {
    const f = { ...emptyFilters, q: "Skin", name: "Dr Raman", place: "Te Aro", role: "GP" as const, lang: "Hindi", mode: "video" as const };
    expect(filtersFromQuery(Object.fromEntries(new URLSearchParams(filtersToQuery(f))))).toEqual(f);
    expect(filtersToQuery(emptyFilters)).toBe("");
    expect(isFiltered(emptyFilters)).toBe(false);
    expect(isFiltered(f)).toBe(true);
  });

  it("UT-SRC-11 unknown URL values fall back to safe defaults", () => {
    expect(filtersFromQuery({ role: "Surgeon", mode: "fax" })).toMatchObject({ role: "all", mode: "any" });
  });

  it("UT-SRC-12 search suggestions include specialties, names and places", async () => {
    const o = searchOptions(await getClinicians());
    expect(o.specialties).toContain("Paediatrics");
    expect(o.names).toContain("Mei Chen");
    expect(o.places).toEqual(expect.arrayContaining(["Riccarton", "Christchurch", "Canterbury"]));
  });
});
