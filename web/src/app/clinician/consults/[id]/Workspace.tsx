"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { Appointment, IntakeRecord } from "@/lib/types";
import type { ClinicalRecord } from "@/lib/clinician";
import { formatTime } from "@/lib/format";
import {
  approveSummaryAction,
  completeConsultAction,
  saveNotesAction,
  saveSummaryDraftAction,
  sendSummaryAction,
} from "../../actions";

const savedAt = (iso: string | null) => (iso ? formatTime(iso) : null);

type Tab = "notes" | "prescribe" | "summary" | "gp";

export function Workspace({
  appt,
  intake,
  record,
}: {
  appt: Appointment;
  intake: IntakeRecord;
  record: ClinicalRecord;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [tab, setTab] = useState<Tab>("notes");
  const [notes, setNotes] = useState(record.notes);
  const [notesSavedAt, setNotesSavedAt] = useState(record.notesUpdatedAt);
  const [notesDirty, setNotesDirty] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [rx, setRx] = useState<{ drug: string; directions: string; qty: string }[]>([]);
  const [draft, setDraft] = useState({ drug: "", directions: "", qty: "" });
  const [rxSent, setRxSent] = useState(false);
  const [summary, setSummary] = useState(
    record.summary?.plainEnglish ??
      (appt.aiConsent
        ? `We talked about: ${appt.reason.toLowerCase()}. [Clinician: add your assessment and plan here before approving.]`
        : ""),
  );
  const [steps, setSteps] = useState((record.summary?.nextSteps ?? []).join("\n"));
  const [approved, setApproved] = useState(record.summary?.approved ?? false);
  const [sentAt, setSentAt] = useState(record.summary?.sentAt ?? null);
  const [summaryDirty, setSummaryDirty] = useState(false);
  const sent = !!sentAt;
  const stepList = () => steps.split(/\r?\n/);

  function run(
    fn: () => Promise<{ ok: boolean; error?: string; at?: string }>,
    onOk: (at?: string) => void,
    okText: string,
  ) {
    setMessage(null);
    start(async () => {
      const r = await fn();
      if (r.ok) {
        onOk(r.at);
        setMessage({ ok: true, text: okText });
      } else setMessage({ ok: false, text: r.error ?? "Something went wrong." });
    });
  }
  const [intakeAck, setIntakeAck] = useState(false);

  const tabs: [Tab, string][] = [
    ["notes", "Consult notes"],
    ["prescribe", "E-prescribe"],
    ["summary", "Patient summary"],
    ["gp", "GP letter"],
  ];

  return (
    <div className="container-page py-8">
      <Link href="/clinician" className="text-teal-700 hover:underline">← Queue</Link>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">{intake.patientName}</h1>
          <p className="text-ink-700">
            {intake.age} yrs · {formatTime(appt.start)} · <span className="capitalize">{appt.mode}</span> · {appt.language}
            {appt.interpreter && " (interpreter)"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-primary">{appt.mode === "video" ? "Start video" : "Call patient"}</button>
          <button type="button" className="btn-secondary">Switch to phone</button>
          <button type="button" className="btn-ghost text-alert-700 hover:bg-alert-50">Refer to ED / 111</button>
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_1.5fr]">
        {/* Intake */}
        <aside className="space-y-6">
          <section className="card">
            <h2 className="text-lg font-semibold">Intake (patient&apos;s words)</h2>
            <dl className="mt-3 space-y-3 text-sm">
              <Field k="Reason" v={appt.reason} />
              <Field k="Symptoms" v={intake.symptoms} />
              <Field k="Duration" v={intake.duration} />
              <Field k="Medicines" v={intake.medications} />
              <Field k="Allergies" v={intake.allergies} highlight={intake.allergies !== "None known"} />
              <Field k="Pregnant" v={intake.pregnant ? "Yes" : "No"} />
              <Field k="Usual GP" v={intake.enrolledGp ?? "Not enrolled"} />
              <Field k="Triage" v="No red flags answered" />
            </dl>
          </section>

          {appt.aiConsent && intake.aiDraftSummary ? (
            <section className="card border-2 border-dashed border-kowhai-500 bg-kowhai-300/15">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold">AI intake summary</h2>
                <span className="badge bg-kowhai-300 text-ink-900">Draft · verify</span>
              </div>
              <p className="mt-3 text-sm">{intake.aiDraftSummary}</p>
              <p className="hint mt-3">Generated from the patient&apos;s answers only. Not a diagnosis. Check against the intake above.</p>
              <label className="mt-3 flex items-center gap-2 text-sm">
                <input type="checkbox" className="h-4 w-4 accent-teal-600" checked={intakeAck} onChange={(e) => setIntakeAck(e.target.checked)} />
                I&apos;ve checked this against the patient&apos;s answers
              </label>
            </section>
          ) : (
            <section className="card bg-sand-100 text-sm text-ink-700">
              <strong>AI off for this patient.</strong> The patient declined AI-drafted notes. Write
              notes and summaries manually.
            </section>
          )}
        </aside>

        {/* Work area */}
        <section className="card p-0">
          <div role="tablist" aria-label="Consult tools" className="flex overflow-x-auto border-b border-sand-200">
            {tabs.map(([id, label]) => (
              <button
                key={id}
                role="tab"
                type="button"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={`whitespace-nowrap border-b-3 px-5 py-4 font-semibold ${
                  tab === id ? "border-teal-600 text-teal-800" : "border-transparent text-ink-500 hover:text-ink-900"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="p-6">
            {tab === "notes" && (
              <div className="space-y-4">
                <label htmlFor="notes" className="label">Clinical notes (private to clinicians)</label>
                <textarea
                  id="notes"
                  rows={14}
                  className="input font-mono text-sm"
                  placeholder={"S:\nO:\nA:\nP:"}
                  value={notes}
                  onChange={(e) => {
                    setNotes(e.target.value);
                    setNotesDirty(true);
                  }}
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    className="btn-primary"
                    disabled={pending || !notesDirty}
                    onClick={() =>
                      run(
                        () => saveNotesAction(appt.id, notes),
                        (at) => {
                          setNotesSavedAt(at ?? null);
                          setNotesDirty(false);
                        },
                        "Notes saved.",
                      )
                    }
                  >
                    {pending ? "Saving…" : "Save notes"}
                  </button>
                  <button type="button" className="btn-secondary">Issue medical certificate</button>
                  <button type="button" className="btn-ghost">Create referral</button>
                  <span className="hint ml-auto">
                    {notesDirty ? "Unsaved changes" : notesSavedAt ? `Saved at ${savedAt(notesSavedAt)}` : "Not saved yet"}
                  </span>
                </div>
              </div>
            )}

            {tab === "prescribe" && (
              <div className="space-y-5">
                <p className="rounded-xl bg-sand-100 p-3 text-sm text-ink-700">
                  Prescriptions are created in the NZePS-certified prescribing system and sent to the
                  patient&apos;s chosen pharmacy. Allergies: <strong className="text-alert-700">{intake.allergies}</strong>
                </p>
                <div className="grid gap-3 sm:grid-cols-[2fr_2fr_1fr_auto]">
                  <div>
                    <label htmlFor="drug" className="label text-sm">Medicine</label>
                    <input id="drug" className="input" value={draft.drug} onChange={(e) => setDraft({ ...draft, drug: e.target.value })} />
                  </div>
                  <div>
                    <label htmlFor="dir" className="label text-sm">Directions</label>
                    <input id="dir" className="input" value={draft.directions} onChange={(e) => setDraft({ ...draft, directions: e.target.value })} />
                  </div>
                  <div>
                    <label htmlFor="qty" className="label text-sm">Qty</label>
                    <input id="qty" className="input" value={draft.qty} onChange={(e) => setDraft({ ...draft, qty: e.target.value })} />
                  </div>
                  <button
                    type="button"
                    className="btn-secondary self-end"
                    disabled={!draft.drug}
                    onClick={() => {
                      setRx([...rx, draft]);
                      setDraft({ drug: "", directions: "", qty: "" });
                    }}
                  >
                    Add
                  </button>
                </div>
                {rx.length > 0 && (
                  <ul className="divide-y divide-sand-200 rounded-xl border border-sand-200">
                    {rx.map((r, i) => (
                      <li key={i} className="flex justify-between gap-3 p-3">
                        <span><strong>{r.drug}</strong> — {r.directions} {r.qty && `· ${r.qty}`}</span>
                        <button type="button" className="text-sm text-alert-700" onClick={() => setRx(rx.filter((_, j) => j !== i))}>Remove</button>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="flex items-center gap-3">
                  <button type="button" className="btn-primary" disabled={!rx.length || rxSent} onClick={() => setRxSent(true)}>
                    {rxSent ? "✓ Sent to NZePS" : "Sign and send to pharmacy"}
                  </button>
                  {rxSent && <span className="font-mono text-sm text-ink-700">Ref NZePS-TEST-0000</span>}
                </div>
              </div>
            )}

            {tab === "summary" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="summary" className="label mb-0">Plain-English summary for the patient</label>
                  <span
                    className={`badge ${
                      sent
                        ? "bg-teal-700 text-white"
                        : approved && !summaryDirty
                          ? "bg-teal-50 text-teal-800"
                          : "bg-kowhai-300/50 text-ink-900"
                    }`}
                  >
                    {sent ? `Sent ${savedAt(sentAt)}` : approved && !summaryDirty ? "Approved — ready to send" : "Draft"}
                  </span>
                </div>
                <textarea
                  id="summary"
                  rows={8}
                  className="input"
                  value={summary}
                  readOnly={sent}
                  onChange={(e) => {
                    setSummary(e.target.value);
                    setSummaryDirty(true);
                    setApproved(false);
                  }}
                />
                <div>
                  <label htmlFor="steps" className="label">What to do next (one per line)</label>
                  <textarea
                    id="steps"
                    rows={4}
                    className="input"
                    value={steps}
                    readOnly={sent}
                    placeholder={"Collect your medicine from the pharmacy.\nBook again if not better in 5 days."}
                    onChange={(e) => {
                      setSteps(e.target.value);
                      setSummaryDirty(true);
                      setApproved(false);
                    }}
                  />
                </div>
                {appt.aiConsent && !sent && (
                  <p className="hint">
                    If AI drafted any of this, check every sentence. It must not contain a diagnosis or dose you
                    didn&apos;t write.
                  </p>
                )}
                {!sent && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      className="btn-ghost"
                      disabled={pending || !summaryDirty}
                      onClick={() =>
                        run(
                          () => saveSummaryDraftAction(appt.id, summary, stepList()),
                          () => {
                            setSummaryDirty(false);
                            setApproved(false);
                          },
                          "Draft saved.",
                        )
                      }
                    >
                      Save draft
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      disabled={pending || (approved && !summaryDirty)}
                      onClick={() =>
                        run(
                          () => approveSummaryAction(appt.id, summary, stepList()),
                          () => {
                            setSummaryDirty(false);
                            setApproved(true);
                          },
                          "Approved. You can now send it.",
                        )
                      }
                    >
                      I&apos;ve reviewed it — approve
                    </button>
                    <button
                      type="button"
                      className="btn-primary"
                      disabled={pending || !approved || summaryDirty}
                      onClick={() =>
                        run(
                          () => sendSummaryAction(appt.id),
                          (at) => setSentAt(at ?? new Date().toISOString()),
                          "Sent to the patient.",
                        )
                      }
                    >
                      Send to patient
                    </button>
                    {(!approved || summaryDirty) && (
                      <span className="hint">Sending is blocked until you approve the latest text.</span>
                    )}
                  </div>
                )}
              </div>
            )}

            {tab === "gp" && (
              <div className="space-y-4">
                {appt.gpShareConsent ? (
                  <>
                    <p className="text-ink-700">
                      Patient consented to share with <strong>{intake.enrolledGp ?? "their GP"}</strong>. Sent by secure messaging.
                    </p>
                    <textarea rows={10} className="input font-mono text-sm" aria-label="GP letter" defaultValue={`Dear colleague,\n\nRe: ${intake.patientName}, ${intake.age} yrs\n\nSeen by online consult today for: ${appt.reason}.\n\nAssessment and plan:\n\nKind regards,\nDr Aroha Ngata (MC-00000-TEST)`} />
                    <button type="button" className="btn-primary">Approve and send to GP</button>
                  </>
                ) : (
                  <p className="rounded-xl bg-sand-100 p-4 text-ink-700">The patient did not consent to sharing with a GP. Nothing will be sent.</p>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-sand-200 p-6">
            <span className="hint">All actions are recorded in the audit log.</span>
            <div className="flex flex-wrap items-center gap-3">
              {message && (
                <span role="status" className={`text-sm font-semibold ${message.ok ? "text-teal-700" : "text-alert-700"}`}>
                  {message.text}
                </span>
              )}
              {record.status === "completed" ? (
                <span className="badge bg-teal-50 text-teal-800">Consult completed</span>
              ) : (
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={pending}
                  onClick={() => {
                    if (notesDirty && !window.confirm("You have unsaved notes. Complete anyway?")) return;
                    run(() => completeConsultAction(appt.id), () => router.push("/clinician"), "Consult completed.");
                  }}
                >
                  Complete consult
                </button>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

function Field({ k, v, highlight }: { k: string; v: string; highlight?: boolean }) {
  return (
    <div>
      <dt className="text-ink-500">{k}</dt>
      <dd className={highlight ? "font-semibold text-alert-700" : "text-ink-900"}>{v}</dd>
    </div>
  );
}
