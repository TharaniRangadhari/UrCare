import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "./Logo";
import { AccountLink } from "./auth";
import { MobileMenu, NavLinks, StaticNavLinks } from "./NavLinks";
import { patientNav } from "./nav-items";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-sand-200 bg-sand-50/95 backdrop-blur">
      <div className="container-page flex items-center justify-between py-3">
        <Logo />
        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          <Suspense fallback={<StaticNavLinks />}>
            <NavLinks />
          </Suspense>
        </nav>
        <div className="hidden items-center gap-2 lg:flex">
          <AccountLink className="btn-ghost px-4 py-2" />
          <Link href="/book" className="btn-primary px-5 py-2.5">
            Book a consult
          </Link>
        </div>
        <MobileMenu items={patientNav} />
      </div>
    </header>
  );
}
