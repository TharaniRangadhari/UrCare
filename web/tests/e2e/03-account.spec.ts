import { expect, test } from "@playwright/test";
import { CLINICIAN, WHETU, book, loginAs } from "./helpers";

test.describe("Sign-in and My account", () => {
  test("E2E-20 My account sends signed-out visitors to sign in", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("link", { name: "My account" }).first()).toHaveAttribute("href", "/sign-in?next=/account");
    await page.goto("/account");
    await expect(page).toHaveURL(/\/sign-in\?role=patient&next=%2Faccount/);
  });

  test("E2E-21 sign in with the form, see history, then sign out", async ({ page }) => {
    await page.goto("/sign-in?next=/account");
    await page.getByLabel("Email").fill(WHETU.email);
    await page.getByLabel("Password", { exact: true }).fill("demo-pass-123");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/account$/);
    await expect(page.getByRole("heading", { name: /Kia ora/ })).toBeVisible();
    await expect(page.getByText("Repeat asthma inhaler")).toBeVisible();
    await expect(page.getByText("Kahu Tāne-Smith").first()).toBeVisible();
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test("E2E-22 sign-in form validates email and password", async ({ page }) => {
    await page.goto("/sign-in");
    await page.getByLabel("Email").fill("not-an-email");
    await page.getByLabel("Password", { exact: true }).fill("short");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Enter a valid email address.");
    await expect(page.getByRole("main").getByRole("alert")).toContainText("at least 8 characters");
  });

  test("E2E-23 create an account", async ({ page }) => {
    await page.goto("/sign-in");
    await page.getByRole("button", { name: "Create an account" }).click();
    await page.getByLabel("Full name").fill("New Patient");
    await page.getByLabel("Email").fill("e2e.new@example.test");
    await page.getByLabel("Mobile").fill("021 000 0000");
    await page.getByLabel("Password", { exact: true }).fill("demo-pass-123");
    await page.getByLabel(/I agree to the terms of service/).check();
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/account$/);
    await expect(page.getByText("No upcoming consults")).toBeVisible();
    await expect(page.getByText("You can set these after your first booking.")).toBeVisible();
  });

  test("E2E-24 reschedule then cancel a booking", async ({ page, context }) => {
    const email = "e2e.change@example.test";
    const id = await book(page, { clinicianId: "np-mei-chen", consult: /Nurse practitioner consult/, email });
    await loginAs(context, { role: "patient", name: "Change Test", email });

    await page.goto(`/account/appointments/${id}/reschedule`);
    await expect(page.getByRole("heading", { name: /Choose a new time with Mei Chen/ })).toBeVisible();
    const newTime = page.locator("label:has(input[name=slot])").last();
    const newLabel = (await newTime.innerText()).split(" · ")[0];
    await newTime.click();
    await page.getByRole("button", { name: "Confirm new time" }).click();
    await expect(page).toHaveURL(/\/account$/);
    await expect(page.getByText(new RegExp(newLabel, "i")).first()).toBeVisible();

    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(page.getByRole("alertdialog")).toContainText("This can't be undone");
    await page.getByRole("button", { name: "Yes, cancel" }).click();
    await expect(page.getByText("Cancelled")).toBeVisible();
    await expect(page.getByText("No upcoming consults")).toBeVisible();
  });

  test("E2E-25 (DC-17) a patient can't open someone else's visit summary", async ({ page, context }) => {
    await loginAs(context, { role: "patient", name: "Intruder", email: "e2e.whetu@example.test" });
    await page.goto("/account/visits/apt-0981"); // belongs to Whetū
    await expect(page.getByText("We couldn't find that page")).toBeVisible();
  });

  test("E2E-26 the owner can open their visit summary with prescription details", async ({ page, context }) => {
    await loginAs(context, WHETU);
    await page.goto("/account/visits/apt-0981");
    await expect(page.getByText("We talked about your asthma")).toBeVisible();
    await expect(page.getByText(/NZePS-TEST/)).toBeVisible();
    await expect(page.getByText(/Checked and approved by Mei Chen/)).toBeVisible();
  });

  test("E2E-27 (DC-18) turning AI off is saved and shows as 'No AI' in the clinician queue", async ({ browser }) => {
    const patient = await browser.newContext();
    await loginAs(patient, WHETU);
    const p = await patient.newPage();
    await p.goto("/account");
    const toggle = p.getByRole("switch", { name: "AI-drafted notes and summaries" });
    await expect(toggle).toHaveAttribute("aria-checked", "true");
    await toggle.click();
    await expect(p.getByText("Saved")).toBeVisible();
    await p.reload();
    await expect(p.getByRole("switch", { name: "AI-drafted notes and summaries" })).toHaveAttribute("aria-checked", "false");

    const clinician = await browser.newContext();
    await loginAs(clinician, CLINICIAN);
    const c = await clinician.newPage();
    await c.goto("/clinician");
    await expect(c.getByRole("row", { name: /Whetū Tāne-Smith/ })).toContainText("No AI");
    await patient.close();
    await clinician.close();
  });
});
