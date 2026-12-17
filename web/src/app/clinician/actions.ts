"use server";

import { updateTag } from "next/cache";
import {
  approveSummary,
  completeConsult,
  saveNotes,
  saveSummaryDraft,
  sendSummary,
  type ActionResult,
} from "@/lib/clinician";

export async function saveNotesAction(id: string, notes: string): Promise<ActionResult> {
  return saveNotes(id, notes);
}

export async function saveSummaryDraftAction(id: string, text: string, steps: string[]): Promise<ActionResult> {
  return saveSummaryDraft(id, text, steps);
}

export async function approveSummaryAction(id: string, text: string, steps: string[]): Promise<ActionResult> {
  return approveSummary(id, text, steps);
}

export async function sendSummaryAction(id: string): Promise<ActionResult> {
  return sendSummary(id);
}

export async function completeConsultAction(id: string): Promise<ActionResult> {
  const r = completeConsult(id);
  if (r.ok) updateTag("queue");
  return r;
}
