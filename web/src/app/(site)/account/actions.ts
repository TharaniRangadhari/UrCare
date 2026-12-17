"use server";

import { updateTag } from "next/cache";
import {
  cancelAppointment,
  rescheduleAppointment,
  updateConsents,
  type ActionResult,
  type Consents,
} from "@/lib/patient";

export async function cancelAction(appointmentId: string): Promise<ActionResult> {
  const r = await cancelAppointment(appointmentId);
  if (r.ok) {
    updateTag("slots");
    updateTag("queue");
  }
  return r;
}

export async function rescheduleAction(appointmentId: string, slotId: string): Promise<ActionResult> {
  const r = await rescheduleAppointment(appointmentId, slotId);
  // Refresh slots either way: a "just taken" error means our list was stale.
  updateTag("slots");
  if (r.ok) updateTag("queue");
  return r;
}

export async function consentsAction(next: Consents): Promise<ActionResult> {
  const r = await updateConsents(next);
  if (r.ok) updateTag("queue"); // queue shows "No AI" / "GP copy" flags
  return r;
}
