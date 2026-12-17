"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { patientNav } from "./nav-items";
import { AccountLink } from "./auth";

function Links({ active }: { active?: string }) {
  return (
    <>
      {patientNav.map((n) => (
        <Link
          key={n.href}
          href={n.href}
          aria-current={active?.startsWith(n.href) ? "page" : undefined}
          className={`rounded-full px-4 py-2 font-medium hover:bg-teal-50 ${
            active?.startsWith(n.href) ? "text-teal-700" : "text-ink-700"
          }`}
        >
          {n.label}
        </Link>
      ))}
    </>
  );
}

export function NavLinks() {
  const pathname = usePathname();
  return <Links active={pathname} />;
}
export function StaticNavLinks() {
  return <Links />;
};

export function MobileMenu({ items }: { items: { href: string; label: string }[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="btn-ghost px-3 py-2 lg:hidden"
        aria-expanded={open}
        aria-controls="mobile-nav"
        onClick={() => setOpen((o) => !o)}
      >
        {open ? "Close" : "Menu"}
      </button>
      {open && (
        <nav
          id="mobile-nav"
          aria-label="Mobile"
          className="absolute inset-x-0 top-full border-b border-t border-sand-200 bg-white lg:hidden"
        >
          <div className="container-page flex flex-col py-3">
            {items.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-2 py-3 text-lg font-medium text-ink-900 hover:bg-teal-50"
              >
                {n.label}
              </Link>
            ))}
            <AccountLink
              onClick={() => setOpen(false)}
              className="rounded-lg px-2 py-3 text-lg font-medium text-ink-900 hover:bg-teal-50"
            />
            <Link href="/book" onClick={() => setOpen(false)} className="btn-primary mt-3">
              Book a consult
            </Link>
          </div>
        </nav>
      )}
    </>
  );
}
