import type { Clinician } from "@/lib/types";

export function RegistrationBadge({ c }: { c: Clinician }) {
  const ok = c.registrationStatus === "Current";
  return (
    <span
      className={`badge ${ok ? "bg-teal-50 text-teal-800" : "bg-sand-100 text-ink-700"}`}
      title={`${c.council} · ${c.registrationNumber}`}
    >
      <span aria-hidden>{ok ? "✓" : "…"}</span>
      {ok ? "Registered" : "Registration being checked"} · {c.council.replace(" of NZ", "")}
    </span>
  );
}
