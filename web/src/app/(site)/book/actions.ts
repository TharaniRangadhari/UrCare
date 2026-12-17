"use server";

import { updateTag } from "next/cache";
import { createBooking, type BookingInput, type BookingResult } from "@/lib/booking";

// Payment is still a placeholder: no card is charged. When Stripe is added,
// create the payment first and only confirm the booking once it succeeds.
export async function bookAppointment(input: BookingInput): Promise<BookingResult> {
  const result = createBooking(input);
  if (result.ok || ("slotTaken" in result && result.slotTaken)) {
    // Refresh cached slot lists and the clinician queue straight away.
    updateTag("slots");
    updateTag("queue");
  }
  return result;
}
