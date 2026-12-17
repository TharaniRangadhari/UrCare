// Site-wide notice while the app runs on mock data. Remove when real
// clinician data comes from the backend.
export function DemoBanner() {
  return (
    // A labelled region, so screen-reader users moving by landmark don't skip it.
    <section aria-label="Demo notice" className="bg-kowhai-300 text-ink-900">
      <p className="container-page py-2 text-center text-sm">
        <strong>Demo only:</strong> every clinician, patient, review and registration number on
        this site is fictional. No real bookings, payments or medical advice.
      </p>
    </section>
  );
}
