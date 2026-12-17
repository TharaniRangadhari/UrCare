"use client";

import Link from "next/link";
import { useState } from "react";
import type { Appointment, Clinician } from "@/lib/types";
import { formatDateTime, initials } from "@/lib/format";
import { Avatar } from "@/components/Avatar";

type Stage = "check" | "waiting" | "live" | "ended";

// UI shell for the consult. The real video will come from a healthcare-grade
// provider (e.g. Daily or Twilio) with NZ/AU hosting and no recording by default.
export function ConsultRoom({ appt, clinician }: { appt: Appointment; clinician: Clinician }) {
  const [stage, setStage] = useState<Stage>("check");
  const [cam, setCam] = useState(true);
  const [mic, setMic] = useState(true);
  const [phone, setPhone] = useState(appt.mode === "phone");

  if (stage === "ended") {
    return (
      <div className="container-page max-w-xl py-16 text-center">
        <h1 className="text-3xl font-bold">Your consult has ended</h1>
        <p className="mt-3 text-lg text-ink-700">
          {clinician.name} is finishing your notes. Your summary will appear in your account,
          usually within the hour. Any prescription goes straight to your pharmacy.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link href="/account" className="btn-primary">Go to my account</Link>
        </div>
        <form className="card mt-10 text-left" onSubmit={(e) => e.preventDefault()}>
          <fieldset>
            <legend className="font-semibold">How was your consult?</legend>
            <div className="mt-3 flex gap-2">
              {["😞", "😐", "🙂", "😀"].map((e, i) => (
                <button key={e} type="button" aria-label={`${i + 1} out of 4`} className="rounded-xl border-2 border-sand-200 px-4 py-2 text-2xl hover:border-teal-600">
                  {e}
                </button>
              ))}
            </div>
          </fieldset>
        </form>
      </div>
    );
  }

  if (stage === "live") {
    return (
      <div className="bg-ink-900 text-white">
        <div className="container-page flex min-h-[70vh] flex-col py-6">
          <div className="flex items-center justify-between text-sm text-white/70">
            <span>Consult with {clinician.name}</span>
            <span className="badge bg-white/10 text-white">🔒 Encrypted · Not recorded</span>
          </div>
          <div className="relative mt-4 flex flex-1 items-center justify-center rounded-2xl bg-ink-700">
            {phone ? (
              <div className="text-center">
                <p className="text-6xl" aria-hidden>📞</p>
                <p className="mt-4 text-xl">{clinician.name} is calling your mobile</p>
                <p className="text-white/70">Stay on this page to see any messages or photos they request.</p>
              </div>
            ) : (
              <div className="text-center">
                <Avatar label={initials(clinician.name)} size="lg" />
                <p className="mt-3 text-white/70">{clinician.name}&apos;s video</p>
              </div>
            )}
            {!phone && (
              <div className="absolute bottom-4 right-4 flex h-28 w-40 items-center justify-center rounded-xl border border-white/20 bg-ink-900 text-sm text-white/60">
                {cam ? "Your camera" : "Camera off"}
              </div>
            )}
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            {!phone && (
              <>
                <button type="button" onClick={() => setMic(!mic)} aria-pressed={!mic} className="btn bg-white/10 text-white hover:bg-white/20">
                  {mic ? "Mute" : "Unmute"}
                </button>
                <button type="button" onClick={() => setCam(!cam)} aria-pressed={!cam} className="btn bg-white/10 text-white hover:bg-white/20">
                  {cam ? "Camera off" : "Camera on"}
                </button>
              </>
            )}
            <button type="button" onClick={() => setPhone(!phone)} className="btn bg-white/10 text-white hover:bg-white/20">
              {phone ? "Switch to video" : "Bad connection? Switch to phone"}
            </button>
            <button type="button" className="btn bg-white/10 text-white hover:bg-white/20">Share a photo</button>
            <button type="button" onClick={() => setStage("ended")} className="btn-danger">
              Leave consult
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container-page max-w-3xl py-12">
      <p className="eyebrow">{stage === "check" ? "Before you join" : "Waiting room"}</p>
      <h1 className="mt-2 text-3xl font-bold">
        {stage === "check" ? "Let's check your device" : `${clinician.name} will be with you shortly`}
      </h1>
      <p className="mt-2 text-ink-700">
        {formatDateTime(appt.start)} · {appt.reason}
      </p>

      {stage === "check" ? (
        <div className="mt-8 grid gap-6 md:grid-cols-[1.3fr_1fr]">
          <div className="flex aspect-video items-center justify-center rounded-2xl bg-ink-900 text-white/70">
            {phone ? "Phone consult — no camera needed" : cam ? "Camera preview" : "Camera off"}
          </div>
          <div className="card space-y-4">
            <Check ok label="Browser supported" />
            <Check ok={!phone && cam} label="Camera" na={phone} />
            <Check ok={mic} label="Microphone" na={phone} />
            <Check ok label="Connection: good" />
            <label className="flex items-center gap-3 border-t border-sand-200 pt-4">
              <input type="checkbox" className="h-5 w-5 accent-teal-600" checked={phone} onChange={(e) => setPhone(e.target.checked)} />
              <span>Call my phone instead (low data)</span>
            </label>
            <button type="button" className="btn-primary w-full" onClick={() => setStage("waiting")}>
              Enter waiting room
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-8 space-y-6">
          <div className="card flex items-center gap-5">
            <Avatar label={initials(clinician.name)} />
            <div className="flex-1">
              <p className="font-semibold">{clinician.name}</p>
              <p className="text-ink-700">Reviewing your answers now · usually within 5 minutes</p>
            </div>
            <span className="relative flex h-3 w-3" aria-hidden>
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-teal-600 opacity-75" />
              <span className="relative inline-flex h-3 w-3 rounded-full bg-teal-600" />
            </span>
          </div>
          <div className="card text-ink-700">
            <p>
              If {clinician.name} hasn&apos;t joined within 10 minutes we&apos;ll offer you
              another clinician or a full refund.
            </p>
          </div>
          <div className="rounded-2xl bg-alert-50 p-5 text-alert-700">
            Feeling much worse while you wait? Call 111.
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="button" className="btn-primary" onClick={() => setStage("live")}>
              (Demo) Clinician joins
            </button>
            <button type="button" className="btn-ghost" onClick={() => setStage("check")}>Back to device check</button>
          </div>
        </div>
      )}
    </div>
  );
}

function Check({ ok, label, na }: { ok: boolean; label: string; na?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span>{label}</span>
      <span className={na ? "text-ink-500" : ok ? "font-semibold text-teal-700" : "font-semibold text-alert-700"}>
        {na ? "Not needed" : ok ? "✓ Ready" : "Check settings"}
      </span>
    </div>
  );
}
