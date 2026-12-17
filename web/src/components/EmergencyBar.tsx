export function EmergencyBar() {
  return (
    // A labelled region, so screen-reader users moving by landmark can find the emergency numbers.
    <section aria-label="Emergency contacts" className="bg-ink-900 text-sm text-white">
      <div className="container-page flex flex-wrap items-center justify-center gap-x-4 gap-y-1 py-2 text-center">
        <span>
          <strong>Emergency?</strong> Call{" "}
          <a href="tel:111" className="font-bold underline underline-offset-2">
            111
          </a>
        </span>
        <span aria-hidden className="hidden sm:inline">
          ·
        </span>
        <span>
          Need to talk? Call or text{" "}
          <a href="tel:1737" className="font-bold underline underline-offset-2">
            1737
          </a>
        </span>
        <span aria-hidden className="hidden sm:inline">
          ·
        </span>
        <span>
          Healthline{" "}
          <a href="tel:0800611116" className="font-bold underline underline-offset-2">
            0800 611 116
          </a>
        </span>
      </div>
    </section>
  );
}
