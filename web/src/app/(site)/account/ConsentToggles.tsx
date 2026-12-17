"use client";

import { useState, useTransition } from "react";
import { consentsAction } from "./actions";

type Consents = { aiConsent: boolean; gpShareConsent: boolean; smsReminders: boolean };

export function ConsentToggles({ initial, enabled }: { initial: Consents; enabled: boolean }) {
  const [values, setValues] = useState(initial);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  function change(key: keyof Consents, value: boolean) {
    const previous = values;
    const next = { ...values, [key]: value };
    setValues(next); // optimistic
    setStatus(null);
    start(async () => {
      const r = await consentsAction(next);
      if (r.ok) setStatus({ ok: true, text: "Saved" });
      else {
        setValues(previous);
        setStatus({ ok: false, text: r.error });
      }
    });
  }

  return (
    <section className="card">
      <h2 className="text-lg font-semibold">Consent &amp; preferences</h2>
      {!enabled && (
        <p className="hint mt-1">You can set these after your first booking.</p>
      )}
      <div className="mt-3 space-y-3">
        <Toggle
          label="AI-drafted notes and summaries"
          checked={values.aiConsent}
          disabled={!enabled || pending}
          onChange={(v) => change("aiConsent", v)}
          hint="Off means your clinician writes everything by hand. Turning it off also applies to upcoming consults."
        />
        <Toggle
          label="Send summaries to my GP"
          checked={values.gpShareConsent}
          disabled={!enabled || pending}
          onChange={(v) => change("gpShareConsent", v)}
        />
        <Toggle
          label="Text message reminders"
          checked={values.smsReminders}
          disabled={!enabled || pending}
          onChange={(v) => change("smsReminders", v)}
          hint="Never includes health details."
        />
      </div>
      <p aria-live="polite" className={`mt-3 text-sm font-semibold ${status?.ok === false ? "text-alert-700" : "text-teal-700"}`}>
        {pending ? "Saving…" : status?.text}
      </p>
    </section>
  );
}

function Toggle({
  label,
  checked,
  onChange,
  hint,
  disabled,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  hint?: string;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <p className="font-medium">{label}</p>
        {hint && <p className="hint">{hint}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-50 ${checked ? "bg-teal-600" : "bg-sand-200"}`}
      >
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? "left-6" : "left-1"}`} />
      </button>
    </div>
  );
}
