import type { Metadata } from "next";
import { Suspense } from "react";
import { getClinicians, getPriceOptions, getSlots } from "@/lib/api";
import { supportedLanguages } from "@/lib/languages";
import { BookingWizard } from "./BookingWizard";

export const metadata: Metadata = { title: "Book a consult" };

export default async function BookPage() {
  const [clinicians, prices, slots] = await Promise.all([
    getClinicians(),
    getPriceOptions(),
    getSlots(),
  ]);
  return (
    <div className="container-page max-w-3xl py-10">
      <Suspense fallback={<p className="py-20 text-center text-ink-500">Loading booking…</p>}>
        <BookingWizard
          clinicians={clinicians}
          prices={prices}
          slots={slots}
          languages={supportedLanguages}
        />
      </Suspense>
    </div>
  );
}
