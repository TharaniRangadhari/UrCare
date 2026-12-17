"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { Slot } from "@/lib/types";
import { formatDay, formatTime } from "@/lib/format";
import { rescheduleAction } from "../../../actions";

export function ReschedulePicker({ appointmentId, slots }: { appointmentId: string; slots: Slot[] }) {
  const router = useRouter();
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const byDay = slots.reduce<Record<string, Slot[]>>((acc, s) => {
    (acc[formatDay(s.start)] ??= []).push(s);
    return acc;
  }, {});

  if (!slots.length) {
    return <p className="card mt-8 text-ink-700">No other times are free with this clinician right now.</p>;
  }

  return (
    <form
      className="mt-8 space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (!selected) return setError("Choose a new time.");
        start(async () => {
          const r = await rescheduleAction(appointmentId, selected);
          if (r.ok) {
            router.push("/account");
            router.refresh();
          } else {
            setError(r.error);
            setSelected(null);
            router.refresh();
          }
        });
      }}
    >
      {error && (
        <p role="alert" className="rounded-xl border-2 border-alert-600 bg-alert-50 p-3 font-semibold text-alert-700">
          {error}
        </p>
      )}
      <fieldset className="card space-y-5">
        <legend className="px-1 text-lg font-semibold">Free times (NZ time)</legend>
        {Object.entries(byDay).map(([day, ds]) => (
          <div key={day}>
            <p className="mb-2 font-medium text-ink-700">{day}</p>
            <div className="flex flex-wrap gap-2">
              {ds.map((s) => (
                <label
                  key={s.id}
                  className={`cursor-pointer rounded-full border-2 px-4 py-2 font-medium has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-kowhai-500 ${
                    selected === s.id ? "border-teal-600 bg-teal-600 text-white" : "border-sand-200 bg-white hover:border-teal-600/50"
                  }`}
                >
                  <input type="radio" name="slot" className="sr-only" checked={selected === s.id} onChange={() => setSelected(s.id)} />
                  {formatTime(s.start)} · {s.mode}
                </label>
              ))}
            </div>
          </div>
        ))}
      </fieldset>
      <button type="submit" className="btn-primary" disabled={pending || !selected}>
        {pending ? "Saving…" : "Confirm new time"}
      </button>
    </form>
  );
}
