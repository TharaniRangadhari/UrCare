import { expect, type BrowserContext, type Page } from "@playwright/test";

export const WHETU = { role: "patient" as const, name: "Whetū Tāne-Smith", email: "whetu@example.test" };
export const CLINICIAN = { role: "clinician" as const, name: "Dr Aroha Ngata", email: "test.clinician@example.test" };

/** Sign in without the form: sets the demo session the app reads (localStorage + cookie). */
export async function loginAs(
  context: BrowserContext,
  user: { role: "patient" | "clinician"; name: string; email: string },
) {
  await context.addInitScript((session) => {
    window.localStorage.setItem("urcare.mockSession", JSON.stringify(session));
  }, user);
  await context.addCookies([
    { name: "urcare_demo_email", value: encodeURIComponent(user.email.toLowerCase()), url: "http://localhost:3100" },
  ]);
}

/** Pill-style choices hide the real radio button; click the visible label like a person would. */
export async function choosePill(page: Page, text: string) {
  const label = page.locator("label", { has: page.locator("input[type=radio]") }).filter({ hasText: new RegExp(`^${text}$`) });
  await label.click();
  await expect(label.locator("input")).toBeChecked();
}

export interface BookingOptions {
  clinicianId: string;
  slotId?: string; // preset a specific time via the URL; otherwise the first free one is picked
  consult?: RegExp; // consult type radio, e.g. /Standard consult/
  symptoms?: string;
  name?: string;
  email: string;
  aiConsent?: boolean;
}

/** Fill the booking wizard up to (not including) pressing Pay. */
export async function fillBooking(page: Page, o: BookingOptions) {
  const qs = new URLSearchParams({ clinician: o.clinicianId, ...(o.slotId ? { slot: o.slotId } : {}) });
  await page.goto(`/book?${qs}`);

  // Step 1: who
  await page.getByRole("radio", { name: /^Me\b/ }).check();
  await page.getByRole("button", { name: "Continue" }).click();

  // Step 2: symptoms
  await page.locator("#symptoms").fill(o.symptoms ?? "Sore ear and blocked feeling since the weekend");
  await page.locator("#duration").selectOption("1 to 3 days");
  await page.getByLabel("None of these").check();
  await choosePill(page, "Not applicable");
  await page.getByRole("button", { name: "Continue" }).click();

  // Step 3: consult type and time
  await expect(page.getByRole("heading", { name: "Choose a consult and time" })).toBeVisible();
  await page.getByRole("radio", { name: o.consult ?? /Standard consult/ }).check();
  if (!o.slotId) await page.locator("label:has(input[name=slot])").first().click();
  await page.getByRole("button", { name: "Continue" }).click();

  // Step 4: details
  await expect(page.getByRole("heading", { name: "Your details" })).toBeVisible();
  await page.locator("#name").fill(o.name ?? "Test Patient");
  await page.locator("#email").fill(o.email);
  await page.locator("#phone").fill("021 000 0000");
  await choosePill(page, o.aiConsent ? "Yes, that's fine" : "No, don't use AI");
  await page.getByRole("button", { name: "Continue" }).click();

  // Step 5: review
  await expect(page.getByRole("heading", { name: "Check and pay" })).toBeVisible();
  await page.getByLabel(/I agree to the terms of service/).check();
}

export async function payAndBook(page: Page) {
  await page.getByRole("button", { name: /^Pay \$/ }).click();
}

/** Complete a booking and return its appointment id. */
export async function book(page: Page, o: BookingOptions) {
  await fillBooking(page, o);
  await payAndBook(page);
  await expect(page.getByRole("heading", { name: "You're booked" })).toBeVisible();
  const href = await page.getByRole("link", { name: "Go to waiting room" }).getAttribute("href");
  return href!.split("/").pop()!;
}
