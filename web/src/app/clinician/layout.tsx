import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/Logo";
import { DemoBanner } from "@/components/DemoBanner";
import { PageLoading } from "@/components/PageLoading";
import { RequireSignIn, SignedInAs, SignOutButton } from "@/components/auth";

export default function ClinicianLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <DemoBanner />
      <header className="border-b border-sand-200 bg-white">
        <div className="container-page flex h-16 items-center justify-between">
          <div className="flex items-center gap-3">
            <Logo href="/clinician" />
            <span className="badge bg-teal-50 text-teal-800">Clinician portal</span>
            <nav aria-label="Portal" className="ml-4 hidden gap-1 text-sm font-medium md:flex">
              <Link href="/clinician" className="rounded-full px-3 py-1.5 text-ink-700 hover:bg-teal-50">Queue</Link>
              <Link href="/clinician/audit" className="rounded-full px-3 py-1.5 text-ink-700 hover:bg-teal-50">Audit log</Link>
            </nav>
          </div>
          <div className="flex items-center gap-4 text-sm">
            <SignedInAs className="hidden text-ink-500 sm:inline" />
            <SignOutButton className="btn-ghost px-4 py-2 text-sm" />
          </div>
        </div>
      </header>
      <main id="main" className="flex-1 bg-sand-50 pb-16">
        <Suspense fallback={<PageLoading />}>
          <RequireSignIn role="clinician">{children}</RequireSignIn>
        </Suspense>
      </main>
    </>
  );
}
