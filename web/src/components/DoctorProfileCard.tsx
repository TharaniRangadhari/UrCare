import Link from "next/link";
import type { Clinician, Slot } from "@/lib/types";
import { formatDay, formatTime, initials, nzd } from "@/lib/format";
import { Avatar } from "./Avatar";
import { RegistrationBadge } from "./RegistrationBadge";

const modeLabel = { video: "📹 Video", phone: "📞 Phone" } as const;

export function DoctorProfileCard({
  c,
  price,
  nextSlots,
  tone,
}: {
  c: Clinician;
  price: number;
  nextSlots: Slot[];
  tone: number;
}) {
  const place =
    c.location.suburb === c.location.city ? c.location.city : `${c.location.suburb}, ${c.location.city}`;

  return (
    <article className="group flex flex-col overflow-hidden rounded-3xl border border-sand-200 bg-white shadow-[0_1px_2px_rgba(20,33,31,0.04)] transition-shadow hover:shadow-lg">
      {/* Header band */}
      <div className="relative bg-gradient-to-r from-teal-50 to-sand-100 px-6 pb-5 pt-6">
        <div className="flex items-start gap-4">
          <Avatar label={initials(c.name)} size="lg" tone={tone} />
          <div className="min-w-0 flex-1">
            <h3 className="text-xl font-bold leading-tight">
              <Link href={`/doctors/${c.id}`} className="after:absolute after:inset-0 hover:underline">
                {c.name}
              </Link>
            </h3>
            <p className="text-ink-700">{c.role}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <RegistrationBadge c={c} />
              <span className="badge bg-white text-ink-900">
                <span className="text-kowhai-500" aria-hidden>★</span> {c.rating}
                <span className="text-ink-500">({c.reviews})</span>
              </span>
            </div>
          </div>
          <div className="text-right">
            <p className="text-2xl font-bold text-teal-800">{nzd(price)}</p>
            <p className="text-xs text-ink-500">incl. GST</p>
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col gap-4 px-6 py-5">
        <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-700">
          <span>📍 {place}</span>
          <span>{c.modes.map((m) => modeLabel[m]).join(" · ")}</span>
        </div>

        <p className="line-clamp-2 text-ink-700">{c.bio}</p>

        <div className="flex flex-wrap gap-1.5">
          {c.specialties.map((s) => (
            <span key={s} className="badge bg-teal-50 text-teal-800">{s}</span>
          ))}
        </div>

        <div>
          <p className="text-sm font-semibold text-ink-900">Speaks</p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {c.languages.map((l) => (
              <span key={l} className="badge border border-sand-200 bg-sand-50 text-ink-700">{l}</span>
            ))}
          </div>
        </div>

        {/* Next times */}
        <div className="relative z-10 mt-auto border-t border-sand-200 pt-4">
          <p className="text-sm font-semibold text-ink-900">Next available</p>
          {nextSlots.length ? (
            <div className="mt-2 flex flex-wrap gap-2">
              {nextSlots.map((s) => (
                <Link
                  key={s.id}
                  href={`/book?clinician=${c.id}&slot=${s.id}`}
                  className="rounded-xl border-2 border-sand-200 px-3 py-1.5 text-sm font-medium hover:border-teal-600 hover:bg-teal-50"
                >
                  <span className="text-ink-500">{formatDay(s.start)}</span> {formatTime(s.start)}
                </Link>
              ))}
            </div>
          ) : (
            <p className="mt-1 text-sm text-ink-500">No times in the next few days.</p>
          )}
        </div>

        <div className="relative z-10 flex flex-wrap gap-2">
          <Link href={`/book?clinician=${c.id}`} className="btn-primary flex-1 py-2.5">
            Book
          </Link>
          <Link href={`/doctors/${c.id}`} className="btn-secondary flex-1 py-2.5">
            View profile
          </Link>
        </div>
      </div>
    </article>
  );
}
