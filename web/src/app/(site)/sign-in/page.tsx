import type { Metadata } from "next";
import { Suspense } from "react";
import { PageLoading } from "@/components/PageLoading";
import { SignInForm } from "./SignInForm";

export const metadata: Metadata = { title: "Sign in" };

async function Form({ searchParams }: { searchParams: PageProps<"/sign-in">["searchParams"] }) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  return (
    <SignInForm
      initialRole={one(sp.role) === "clinician" ? "clinician" : "patient"}
      initialMode={one(sp.mode) === "register" ? "register" : "signin"}
      next={one(sp.next) ?? null}
    />
  );
}

export default function SignInPage(props: PageProps<"/sign-in">) {
  return (
    <div className="container-page grid gap-10 py-14 lg:grid-cols-[1fr_1fr] lg:items-start lg:py-20">
      <div className="hidden lg:block">
        <p className="eyebrow">My account</p>
        <h1 className="mt-3 text-4xl font-bold leading-tight">Your consults, summaries and prescriptions in one place</h1>
        <ul className="mt-8 space-y-5">
          {[
            ["📅", "Manage appointments", "Join your waiting room, reschedule or cancel."],
            ["📝", "Read your visit summaries", "Plain-English notes approved by your clinician."],
            ["💊", "Track prescriptions", "See which pharmacy has your e-prescription."],
            ["👨‍👩‍👧", "Book for your whānau", "Add children and switch between profiles."],
          ].map(([icon, t, d]) => (
            <li key={t} className="flex gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-teal-50 text-2xl" aria-hidden>
                {icon}
              </span>
              <div>
                <p className="font-semibold">{t}</p>
                <p className="text-ink-700">{d}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <div className="mx-auto w-full max-w-md">
        <Suspense fallback={<PageLoading />}>
          <Form searchParams={props.searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
