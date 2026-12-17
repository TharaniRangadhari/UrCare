import Link from "next/link";
import { getClinicians, getPriceOptions } from "@/lib/api";
import { nzd } from "@/lib/format";
import { supportedLanguages } from "@/lib/languages";
import { HomeSearch } from "./HomeSearch";

export default async function Home() {
  const [clinicians, prices] = await Promise.all([getClinicians(), getPriceOptions()]);

  return (
    <>
      {/* Hero + clinician search */}
      <section id="find" className="scroll-mt-20 bg-gradient-to-b from-teal-50 to-sand-50">
        <div className="container-page py-12 lg:py-16">
          <p className="eyebrow">Kia ora · Talofa lava · Mālō e lelei · 你好</p>
          <h1 className="mt-3 max-w-4xl text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
            Find a NZ doctor online today. <span className="text-teal-700">Know the price before you book.</span>
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-ink-700">
            Search by specialty, suburb or city. Video or phone consults with registered GPs and
            nurse practitioners, from {nzd(Math.min(...prices.map((p) => p.priceNzd)))} incl. GST.{" "}
            <Link href="/how-it-works#prices" className="font-semibold text-teal-700 underline underline-offset-2">
              See all prices
            </Link>
          </p>
          <HomeSearch clinicians={clinicians} languages={supportedLanguages} />
        </div>
      </section>

      {/* Safety notice */}
      <section className="container-page pt-12">
        <div className="flex flex-col gap-3 rounded-2xl border-2 border-alert-600/30 bg-alert-50 p-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-ink-900">
            <strong className="text-alert-700">Not for emergencies.</strong> Chest pain, trouble
            breathing, heavy bleeding or a mental health crisis? Don&apos;t book — get help now.
          </p>
          <div className="flex gap-2">
            <a href="tel:111" className="btn-danger py-2">Call 111</a>
            <a href="tel:1737" className="btn-secondary py-2">1737</a>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="container-page py-20">
        <p className="eyebrow">How it works</p>
        <h2 className="mt-2 text-3xl font-bold sm:text-4xl">Four steps, about 20 minutes</h2>
        <ol className="mt-10 grid gap-6 md:grid-cols-4">
          {[
            ["Tell us what's wrong", "A short form in plain language. If anything sounds urgent, we'll point you to the right help straight away."],
            ["Pick a time and price", "Choose a GP or nurse practitioner, video or phone. See the full price before you pay."],
            ["Talk to a clinician", "A registered NZ clinician reviews your answers and talks with you. Interpreter available."],
            ["Get your summary", "A plain-English summary for you, e-prescription to your pharmacy, and — if you agree — a copy to your GP."],
          ].map(([title, body], i) => (
            <li key={title} className="card">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-kowhai-300 font-bold text-ink-900">
                {i + 1}
              </span>
              <h3 className="mt-4 text-lg font-semibold">{title}</h3>
              <p className="mt-2 text-ink-700">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Differentiators */}
      <section className="bg-teal-800 text-white">
        <div className="container-page grid gap-10 py-20 md:grid-cols-3">
          <div>
            <h3 className="text-2xl font-bold text-kowhai-300">Price first</h3>
            <p className="mt-3 text-teal-50">
              Every clinician page and the checkout show the same GST-inclusive NZD price. No
              booking fees, no surprises.
            </p>
          </div>
          <div>
            <h3 className="text-2xl font-bold text-kowhai-300">Your language</h3>
            <p className="mt-3 text-teal-50">
              Clinicians who speak {supportedLanguages.slice(1, 6).join(", ")} and more — or ask
              for a free interpreter when you book.
            </p>
          </div>
          <div>
            <h3 className="text-2xl font-bold text-kowhai-300">Back to your GP</h3>
            <p className="mt-3 text-teal-50">
              With your consent we send a summary to your own GP, so your care stays joined up.
              Not enrolled? We&apos;ll help you find a practice.
            </p>
          </div>
        </div>
      </section>

      {/* AI transparency */}
      <section className="container-page">
        <div className="card grid gap-8 p-8 md:grid-cols-[1fr_1.3fr] md:p-12">
          <div>
            <p className="eyebrow">Honest about AI</p>
            <h2 className="mt-2 text-3xl font-bold">AI helps with paperwork. People make the decisions.</h2>
          </div>
          <div className="space-y-4 text-ink-700">
            <p>
              If you say yes, AI drafts a summary of your answers for the clinician and turns
              their notes into a plain-English summary for you. A clinician checks and signs
              every word.
            </p>
            <p>
              AI never diagnoses, prescribes, gives medicine doses or tells you your symptoms are
              fine. You can say no and still get exactly the same care.
            </p>
            <Link href="/ai-and-privacy" className="btn-secondary">How we use AI and protect your data</Link>
          </div>
        </div>
      </section>
    </>
  );
}
