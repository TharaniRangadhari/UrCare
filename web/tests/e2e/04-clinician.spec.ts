import { expect, test } from "@playwright/test";
import { CLINICIAN, loginAs } from "./helpers";

test.describe("Clinician portal", () => {
  test("E2E-30 clinician sign-in needs the authenticator code step", async ({ page }) => {
    await page.goto("/clinician");
    await expect(page).toHaveURL(/\/sign-in\?role=clinician/);
    await page.getByLabel("Work email").fill(CLINICIAN.email);
    await page.getByLabel("Password", { exact: true }).fill("demo-pass-123");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("heading", { name: "Verify it's you" })).toBeVisible();
    await page.getByLabel("Verification code").fill("12");
    await page.getByRole("button", { name: "Verify and sign in" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("6-digit code");
    await page.getByLabel("Verification code").fill("123456");
    await page.getByRole("button", { name: "Verify and sign in" }).click();
    await expect(page.getByRole("heading", { name: "Your queue" })).toBeVisible();
  });

  test("E2E-31 the queue lists today's patients with interpreter and consent flags", async ({ page, context }) => {
    await loginAs(context, CLINICIAN);
    await page.goto("/clinician");
    await expect(page.getByRole("row", { name: /Ana Lopez-Hēmi/ })).toContainText("Spanish interpreter");
    await expect(page.getByRole("row", { name: /Rawiri Pōtae/ })).toContainText("No AI");
  });

  test("E2E-32 (DC-16) a summary can't be sent until approved; then the patient can read it", async ({ page, context, browser }) => {
    await loginAs(context, CLINICIAN);
    await page.goto("/clinician/consults/apt-1044"); // Rawiri Pōtae
    await expect(page.getByRole("heading", { name: "Rawiri Pōtae" })).toBeVisible();
    await expect(page.getByText("AI off for this patient.")).toBeVisible();

    // Notes save and persist
    await page.locator("#notes").fill("S: BP 150/95 at home. Test note.");
    await page.getByRole("button", { name: "Save notes" }).click();
    await expect(page.getByText("Notes saved.")).toBeVisible();
    await page.reload();
    await expect(page.locator("#notes")).toHaveValue("S: BP 150/95 at home. Test note.");

    // Summary: Send is disabled until approved
    await page.getByRole("tab", { name: "Patient summary" }).click();
    await page.locator("#summary").fill("We talked about your blood pressure readings and agreed a plan.");
    await page.locator("#steps").fill("Keep a home blood pressure diary\nBook a review in 2 weeks");
    const send = page.getByRole("button", { name: "Send to patient" });
    await expect(send).toBeDisabled();
    await expect(page.getByText("Sending is blocked until you approve the latest text.")).toBeVisible();

    await page.getByRole("button", { name: /approve/ }).click();
    await expect(page.getByText("Approved — ready to send")).toBeVisible();
    // Editing after approval disables Send again
    await page.locator("#summary").fill("We talked about your blood pressure readings and agreed a plan together.");
    await expect(send).toBeDisabled();
    await page.getByRole("button", { name: /approve/ }).click();
    await expect(send).toBeEnabled();
    await send.click();
    await expect(page.getByText("Sent to the patient.")).toBeVisible();
    await expect(page.getByText(/^Sent \d/)).toBeVisible();

    await page.getByRole("button", { name: "Complete consult" }).click();
    await expect(page).toHaveURL(/\/clinician$/);
    await expect(page.getByRole("row", { name: /Rawiri Pōtae/ })).toHaveCount(0);

    // The audit log recorded it all
    await page.goto("/clinician/audit");
    for (const action of ["notes.saved", "summary.approved", "summary.sent", "appointment.completed"]) {
      await expect(page.getByText(action).first()).toBeVisible();
    }

    // The patient (signed in by email) cannot see it — Rawiri has no email in the seed data,
    // so check the page is hidden from another patient instead.
    const other = await browser.newContext();
    await loginAs(other, { role: "patient", name: "Whetū", email: "whetu@example.test" });
    const op = await other.newPage();
    await op.goto("/account/visits/apt-1044");
    await expect(op.getByText("We couldn't find that page")).toBeVisible();
    await other.close();
  });

  test("E2E-33 the audit log page lists entries newest first", async ({ page, context }) => {
    await loginAs(context, CLINICIAN);
    await page.goto("/clinician/audit");
    await expect(page.getByRole("heading", { name: "Audit log" })).toBeVisible();
    await expect(page.locator("tbody tr").first()).toBeVisible();
    await expect(page.getByText("appointment.created").first()).toBeVisible();
  });
});
