"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { cancelAction } from "./actions";

export function CancelButton({ appointmentId, when }: { appointmentId: string; when: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (!confirming) {
    return (
      <button type="button" className="btn-ghost flex-1 py-2 text-sm text-alert-700 hover:bg-alert-50" onClick={() => setConfirming(true)}>
        Cancel
      </button>
    );
  }

  return (
    <div role="alertdialog" aria-label="Cancel this appointment?" className="rounded-xl border-2 border-alert-600/40 bg-alert-50 p-3 text-sm">
      <p className="font-semibold text-ink-900">Cancel your consult on {when}?</p>
      <p className="mt-1 text-ink-700">You&apos;ll get a full refund. This can&apos;t be undone.</p>
      {error && <p className="mt-2 font-semibold text-alert-700">{error}</p>}
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          className="btn-danger px-4 py-2 text-sm"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await cancelAction(appointmentId);
              if (r.ok) router.refresh();
              else setError(r.error);
            })
          }
        >
          {pending ? "Cancelling…" : "Yes, cancel"}
        </button>
        <button type="button" className="btn-ghost px-4 py-2 text-sm" onClick={() => setConfirming(false)}>
          Keep it
        </button>
      </div>
    </div>
  );
}
