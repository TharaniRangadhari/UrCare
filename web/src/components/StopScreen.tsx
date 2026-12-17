import type { TriageOutcome } from "@/lib/triage";

type Stop = Extract<TriageOutcome, { stop: true }>;

export function StopScreen({ outcome, onBack }: { outcome: Stop; onBack?: () => void }) {
  const mh = outcome.kind === "mental-health";
  return (
    <section
      role="alert"
      aria-live="assertive"
      className={`rounded-2xl border-2 p-6 sm:p-8 ${
        mh ? "border-teal-600 bg-teal-50" : "border-alert-600 bg-alert-50"
      }`}
    >
      <h2 className={`text-2xl font-bold ${mh ? "text-teal-800" : "text-alert-700"}`}>
        {outcome.title}
      </h2>
      <p className="mt-3 text-lg text-ink-900">{outcome.message}</p>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <a href="tel:111" className={mh ? "btn-primary text-lg" : "btn-danger text-lg"}>
          Call 111
        </a>
        {mh ? (
          <a href="tel:1737" className="btn-secondary text-lg">
            Call or text 1737
          </a>
        ) : (
          <a href="tel:0800611116" className="btn-secondary text-lg">
            Healthline 0800 611 116
          </a>
        )}
      </div>

      {mh && (
        <p className="mt-4 text-ink-700">
          Other free support: Lifeline 0800 543 354 · Youthline 0800 376 633 · Suicide Crisis
          Helpline 0508 828 865.
        </p>
      )}

      <p className="mt-6 text-sm text-ink-500">
        We haven&apos;t booked anything or charged you. {mh ? "" : "An online consult isn't the right place for this."}
      </p>
      {onBack && (
        <button type="button" onClick={onBack} className="btn-ghost mt-2 px-0">
          ← I made a mistake, go back
        </button>
      )}
    </section>
  );
}
