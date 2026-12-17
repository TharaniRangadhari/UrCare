import Link from "next/link";
import { Logo } from "./Logo";

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-sand-200 bg-sand-100">
      <div className="container-page grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-3">
          <Logo />
          <p className="text-sm text-ink-700">
            Online consults with NZ-registered doctors and nurse practitioners. Not for
            emergencies — call 111.
          </p>
        </div>
        <div>
          <h2 className="mb-3 font-semibold">Patients</h2>
          <ul className="space-y-2 text-sm text-ink-700">
            <li><Link href="/book" className="hover:underline">Book a consult</Link></li>
            <li><Link href="/doctors" className="hover:underline">Find a clinician</Link></li>
            <li><Link href="/how-it-works#prices" className="hover:underline">Prices</Link></li>
            <li><Link href="/account" className="hover:underline">My account</Link></li>
          </ul>
        </div>
        <div>
          <h2 className="mb-3 font-semibold">Trust</h2>
          <ul className="space-y-2 text-sm text-ink-700">
            <li><Link href="/ai-and-privacy" className="hover:underline">How we use AI</Link></li>
            <li><Link href="/ai-and-privacy#privacy" className="hover:underline">Privacy statement</Link></li>
            <li><Link href="/ai-and-privacy#rights" className="hover:underline">Code of Rights &amp; complaints</Link></li>
          </ul>
        </div>
        <div>
          <h2 className="mb-3 font-semibold">Clinicians</h2>
          <ul className="space-y-2 text-sm text-ink-700">
            <li><Link href="/sign-in?role=clinician" className="hover:underline">Clinician sign in</Link></li>
            <li><Link href="/clinician" className="hover:underline">Portal (demo)</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-sand-200">
        <div className="container-page flex flex-col gap-2 py-5 text-xs text-ink-500 sm:flex-row sm:justify-between">
          <p>© 2026 UrCare (working name). Prototype — all people and data shown are fictional.</p>
          <p>Prices in NZD, GST inclusive.</p>
        </div>
      </div>
    </footer>
  );
}
