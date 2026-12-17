import type { Metadata } from "next";
import Link from "next/link";
import { getPriceOptions } from "@/lib/api";
import { nzd } from "@/lib/format";

export const metadata: Metadata = { title: "How it works" };

type IconName = "chat" | "shield" | "calendar" | "card" | "video" | "doc";

function Icon({ name, className = "h-7 w-7" }: { name: IconName; className?: string }) {
  const paths: Record<IconName, React.ReactNode> = {
    chat: <path d="M4 5h16v11H8l-4 4V5Zm4 4h8M8 12h5" />,
    shield: <path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6l-8-3Zm-3 9 2 2 4-4" />,
    calendar: <path d="M4 6h16v14H4V6Zm0 4h16M8 3v4m8-4v4M8 14h3" />,
    card: <path d="M3 6h18v12H3V6Zm0 4h18M7 15h4" />,
    video: <path d="M3 7h12v10H3V7Zm12 4 6-3v8l-6-3" />,
    doc: <path d="M6 3h8l4 4v14H6V3Zm8 0v4h4M9 12h6M9 16h6" />,
  };
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {paths[name]}
    </svg>
  );
}

const steps: {
  icon: IconName;
  title: string;
  time: string;
  you: string;
  us: string;
  safety?: boolean;
}[] = [
  {
    icon: "chat",
    title: "Tell us what's going on",
    time: "About 3 min",
    you: "Answer a few plain-language questions about your symptoms. Book for yourself, your child (6 months+), or someone you care for.",
    us: "We save your answers securely so you only tell your story once.",
  },
  {
    icon: "shield",
    title: "Quick safety check",
    time: "Instant",
    you: "Tell us if any warning signs apply, like chest pain or trouble breathing.",
    us: "If something sounds urgent, we stop the booking and show you who to call. You're never charged.",
    safety: true,
  },
  {
    icon: "calendar",
    title: "Choose who and when",
    time: "About 2 min",
    you: "Pick a GP or nurse practitioner, video or phone, and a time. Filter by specialty, language or location.",
    us: "We show each clinician's registration status and the all-in price up front.",
  },
  {
    icon: "card",
    title: "Pay the price you saw",
    time: "1 min",
    you: "Pay securely by card. Ask for an interpreter if you'd like one — it's free.",
    us: "The checkout price matches the clinician's page, GST included. No booking fee.",
  },
  {
    icon: "video",
    title: "Talk to your clinician",
    time: "15–30 min",
    you: "Join from your phone or computer when we text you. No app to download.",
    us: "Your clinician reads your answers first. If video drops, they switch to a phone call.",
  },
  {
    icon: "doc",
    title: "Get your plan",
    time: "Within the hour",
    you: "Read your plain-English summary in your account and collect any medicine from your pharmacy.",
    us: "E-prescriptions go straight to your pharmacy. With your OK, a summary goes to your own GP.",
  },
];

const faqs = [
  {
    q: "Do I need to be enrolled with a GP?",
    a: "No. Anyone in New Zealand can book. If you're not enrolled, we can help you find a practice that's taking new patients.",
  },
  {
    q: "Can I get a prescription?",
    a: "If your clinician thinks it's safe and right for you, they send an e-prescription to the pharmacy you choose. Some medicines, such as first prescriptions of controlled drugs, need an in-person visit.",
  },
  {
    q: "What if I need to be seen in person?",
    a: "Your clinician will tell you where to go and why. If we decide online isn't safe for you, you get a full refund.",
  },
  {
    q: "Is AI involved in my care?",
    a: "Only if you say yes, and only to help with paperwork — never to diagnose or prescribe. A clinician checks everything. You can say no and get exactly the same care.",
  },
  {
    q: "What if my clinician doesn't show up?",
    a: "If they haven't joined within 10 minutes, we'll offer another clinician straight away or a full refund.",
  },
  {
    q: "Can I book for my child?",
    a: "Yes, for children aged 6 months to 13 years. A parent or guardian needs to be there for the whole consult. Babies under 6 months need to be seen in person.",
  },
];

export default async function HowItWorks() {
  const prices = await getPriceOptions();
  return (
    <>
      {/* Hero */}
      <section className="bg-gradient-to-b from-teal-50 to-sand-50">
        <div className="container-page grid items-center gap-10 py-14 lg:grid-cols-[1.3fr_1fr] lg:py-20">
          <div>
            <p className="eyebrow">How it works</p>
            <h1 className="mt-3 text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
              From &ldquo;I need a doctor&rdquo; to a plan in about{" "}
              <span className="text-teal-700">20 minutes</span>
            </h1>
            <p className="mt-5 max-w-2xl text-lg text-ink-700">
              Six simple steps, a safety check built in, a clear price before you book, and a
              registered NZ clinician making every decision about your care.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/book" className="btn-primary px-8 py-4 text-lg">Start booking</Link>
              <a href="#process" className="btn-secondary px-8 py-4 text-lg">See the steps</a>
              <a href="#prices" className="btn-ghost px-6 py-4 text-lg">See prices</a>
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-4">
            {[
              ["~20 min", "Start to finish"],
              ["7 days", "7am – 10pm"],
              ["$0", "Booking fee"],
              ["10+", "Languages & free interpreters"],
            ].map(([v, l]) => (
              <div key={l} className="card p-5 text-center">
                <dt className="sr-only">{l}</dt>
                <dd>
                  <span className="block text-3xl font-bold text-teal-800">{v}</span>
                  <span className="text-sm text-ink-700">{l}</span>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Process overview (horizontal on desktop) */}
      <section id="process" className="container-page scroll-mt-24 py-16">
        <p className="eyebrow">The process</p>
        <h2 className="mt-2 text-3xl font-bold sm:text-4xl">Six steps, at a glance</h2>
        <ol className="relative mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-6 lg:gap-4">
          <span aria-hidden className="absolute left-[8.33%] right-[8.33%] top-8 hidden h-1 rounded-full bg-teal-100 lg:block" />
          {steps.map((s, i) => (
            <li key={s.title} className="relative flex flex-col items-center text-center">
              <span
                className={`relative z-10 flex h-16 w-16 items-center justify-center rounded-full border-4 border-sand-50 ${
                  s.safety ? "bg-alert-600 text-white" : "bg-teal-700 text-white"
                }`}
              >
                <Icon name={s.icon} />
              </span>
              <span className="mt-3 text-sm font-semibold text-ink-500">Step {i + 1}</span>
              <span className="font-semibold leading-snug">{s.title}</span>
              <span className="mt-1 badge bg-kowhai-300/50 text-ink-900">{s.time}</span>
            </li>
          ))}
        </ol>
      </section>

      {/* Detailed steps */}
      <section className="bg-white py-16">
        <div className="container-page">
          <p className="eyebrow">Step by step</p>
          <h2 className="mt-2 text-3xl font-bold sm:text-4xl">What you do, and what we do</h2>
          <ol className="mt-10 space-y-6">
            {steps.map((s, i) => (
              <li
                key={s.title}
                className={`grid gap-6 rounded-2xl border-2 p-6 md:grid-cols-[auto_1fr_1fr] md:items-start md:p-8 ${
                  s.safety ? "border-alert-600/40 bg-alert-50" : "border-sand-200 bg-sand-50"
                }`}
              >
                <div className="flex items-center gap-4 md:w-64 md:flex-col md:items-start">
                  <span
                    className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-white ${
                      s.safety ? "bg-alert-600" : "bg-teal-700"
                    }`}
                  >
                    <Icon name={s.icon} />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-ink-500">
                      Step {i + 1} · {s.time}
                    </p>
                    <h3 className="text-xl font-bold">{s.title}</h3>
                  </div>
                </div>
                <div>
                  <p className="text-sm font-semibold uppercase tracking-wide text-teal-700">You</p>
                  <p className="mt-1 text-ink-900">{s.you}</p>
                </div>
                <div>
                  <p className={`text-sm font-semibold uppercase tracking-wide ${s.safety ? "text-alert-700" : "text-teal-700"}`}>
                    UrCare
                  </p>
                  <p className="mt-1 text-ink-900">{s.us}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Prices */}
      <section id="prices" className="container-page scroll-mt-24 py-16">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.6fr]">
          <div>
            <p className="eyebrow">Prices</p>
            <h2 className="mt-2 text-3xl font-bold sm:text-4xl">One clear price, shown before you book</h2>
            <p className="mt-4 text-lg text-ink-700">
              All prices are in New Zealand dollars and include GST. The price here is the price at
              checkout — no booking fee.
            </p>
          </div>
          <div className="card space-y-4 p-7 shadow-lg">
            <p className="eyebrow">All-in prices, no surprises</p>
            <ul className="divide-y divide-sand-200">
              {prices.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
                  <div className="min-w-0 flex-1">
                    <h3 className="text-lg font-semibold">{p.label}</h3>
                    <p className="text-sm text-ink-500">
                      {p.minutes} min · {p.clinicianRole === "Any" ? "GP or NP" : p.clinicianRole}
                    </p>
                    <p className="mt-1 text-sm text-ink-700">{p.description}</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <p className="text-xl font-bold text-teal-800">{nzd(p.priceNzd)}</p>
                    <Link href={`/book?type=${p.id}`} className="btn-secondary px-4 py-2 text-sm">
                      Book
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
            <p className="text-sm text-ink-500">
              The price you see is the price you pay. Prescriptions sent to your pharmacy at no extra
              charge (pharmacy fees may apply).
            </p>
          </div>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-2">
          <div className="card">
            <h3 className="text-xl font-semibold">What&apos;s included</h3>
            <ul className="mt-4 space-y-2 text-ink-700">
              <li>✓ Video or phone consult with a registered NZ clinician</li>
              <li>✓ E-prescription sent to the pharmacy you choose</li>
              <li>✓ Plain-English visit summary in your account</li>
              <li>✓ Summary sent to your own GP, if you agree</li>
              <li>✓ Free interpreter on request</li>
              <li>✓ Medical certificate for work or study, if appropriate</li>
            </ul>
          </div>
          <div className="card">
            <h3 className="text-xl font-semibold">Refunds and fairness</h3>
            <ul className="mt-4 space-y-2 text-ink-700">
              <li>• Full refund if your clinician doesn&apos;t join within 10 minutes.</li>
              <li>• Free cancellation up to 1 hour before your appointment.</li>
              <li>• Full refund if we decide online isn&apos;t safe for you and send you elsewhere.</li>
              <li>• Pharmacy charges for medicines are separate and set by the pharmacy.</li>
              <li className="text-ink-500">
                Funded or subsidised options may be available through our clinical partners —
                details coming soon.
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* What you'll need */}
      <section className="container-page py-16">
        <div className="grid gap-10 lg:grid-cols-[1fr_2fr]">
          <div>
            <p className="eyebrow">Before you start</p>
            <h2 className="mt-2 text-3xl font-bold">What you&apos;ll need</h2>
            <p className="mt-3 text-ink-700">Having these ready makes your consult quicker.</p>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2">
            {[
              ["📱", "A phone or computer", "Video works in your browser. Phone consults need only a mobile."],
              ["💊", "Your medicines list", "Names and doses of anything you take, including supplements."],
              ["📷", "Photos, if relevant", "For skin, eye or wound concerns — good light helps."],
              ["🏥", "Your GP's details", "So we can send them a summary, if you agree."],
            ].map(([icon, t, d]) => (
              <li key={t} className="card flex gap-4">
                <span className="text-3xl" aria-hidden>{icon}</span>
                <div>
                  <p className="font-semibold">{t}</p>
                  <p className="text-ink-700">{d}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Online vs in person */}
      <section className="container-page pb-16">
        <h2 className="text-3xl font-bold">What we can and can&apos;t help with online</h2>
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <div className="card border-2 border-teal-600/30">
            <h3 className="flex items-center gap-2 text-xl font-semibold text-teal-800">
              <span aria-hidden>✓</span> Good for online
            </h3>
            <ul className="mt-4 grid gap-2 text-ink-700 sm:grid-cols-2">
              {[
                "Colds, sore throats, ears, sinuses",
                "Urinary symptoms",
                "Skin rashes (with photos)",
                "Repeat medicines you already take",
                "Contraception & sexual health",
                "Medical certificates",
              ].map((x) => (
                <li key={x} className="flex gap-2"><span className="text-teal-600" aria-hidden>•</span>{x}</li>
              ))}
            </ul>
          </div>
          <div className="card border-2 border-alert-600/30">
            <h3 className="flex items-center gap-2 text-xl font-semibold text-alert-700">
              <span aria-hidden>!</span> Needs in-person or urgent care
            </h3>
            <ul className="mt-4 grid gap-2 text-ink-700 sm:grid-cols-2">
              {[
                "Chest pain or trouble breathing — call 111",
                "Babies under 6 months",
                "Serious injuries",
                "Bleeding in pregnancy",
                "First prescription of controlled drugs",
                "Anything needing a physical exam",
              ].map((x) => (
                <li key={x} className="flex gap-2"><span className="text-alert-600" aria-hidden>•</span>{x}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="bg-white py-16">
        <div className="container-page grid gap-10 lg:grid-cols-[1fr_2fr]">
          <div>
            <p className="eyebrow">Questions</p>
            <h2 className="mt-2 text-3xl font-bold">Common questions</h2>
          </div>
          <div className="divide-y divide-sand-200 rounded-2xl border border-sand-200">
            {faqs.map((f) => (
              <details key={f.q} className="group p-5 [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-semibold">
                  {f.q}
                  <span aria-hidden className="text-2xl text-teal-700 transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-ink-700">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="container-page pt-16">
        <div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-teal-800 p-8 text-white md:flex-row md:items-center md:p-12">
          <div>
            <h2 className="text-3xl font-bold">Ready when you are</h2>
            <p className="mt-2 text-teal-50">See a registered NZ clinician today. Know the price before you book.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/book" className="btn bg-kowhai-300 px-8 py-4 text-lg text-ink-900 hover:bg-kowhai-500">
              Start booking
            </Link>
            <Link href="/doctors" className="btn border-2 border-white px-8 py-4 text-lg text-white hover:bg-white/10">
              Find a clinician
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
