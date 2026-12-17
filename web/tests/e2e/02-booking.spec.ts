import { expect, test } from "@playwright/test";
import { book, choosePill, fillBooking, loginAs, payAndBook } from "./helpers";

test.describe("Booking", () => {
  async function startSymptoms(page: import("@playwright/test").Page) {
    await page.goto("/book");
    await page.getByRole("radio", { name: /^Me\b/ }).check();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.locator("#duration").selectOption("Today");
    await choosePill(page, "Not applicable");
  }

  test("E2E-10 (DC-01) chest pain stops the booking with 111 advice", async ({ page }) => {
    await startSymptoms(page);
    await page.locator("#symptoms").fill("I have crushing chest pain");
    await page.getByLabel("None of these").check();
    await page.getByRole("button", { name: "Continue" }).click();
    const alert = page.getByRole("main").getByRole("alert");
    await expect(alert).toContainText("This needs urgent care");
    await expect(alert.getByRole("link", { name: "Call 111" })).toHaveAttribute("href", "tel:111");
    await expect(alert).toContainText("We haven't booked anything or charged you");
  });

  test("E2E-11 (DC-02) plain-English breathing wording also stops", async ({ page }) => {
    await startSymptoms(page);
    await page.locator("#symptoms").fill("it's hard to breathe");
    await page.getByLabel("None of these").check();
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("urgent care");
  });

  test("E2E-12 (DC-03) a mental health crisis shows 111 and 1737, with no booking offered", async ({ page }) => {
    await startSymptoms(page);
    await page.locator("#symptoms").fill("feeling very low");
    await page.getByLabel("Thoughts of ending my life or harming myself").check();
    await page.getByRole("button", { name: "Continue" }).click();
    const alert = page.getByRole("main").getByRole("alert");
    await expect(alert).toContainText("You don't have to go through this alone");
    await expect(alert.getByRole("link", { name: "Call or text 1737" })).toHaveAttribute("href", "tel:1737");
    await expect(page.getByRole("button", { name: /Pay/ })).toHaveCount(0);
  });

  test("E2E-13 (DC-04) a baby under 6 months is directed to in-person care", async ({ page }) => {
    await page.goto("/book");
    await page.getByRole("radio", { name: /^My child/ }).check();
    await page.getByLabel("Child's full name").fill("Baby Test");
    await page.getByLabel("Child's date of birth").fill("2026-09-01");
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Babies under 6 months need to be seen in person");
    await expect(page.getByRole("main").getByRole("alert")).toContainText("0800 611 116");
  });

  test("E2E-14 (DC-05) pregnancy with bleeding stops with urgent advice", async ({ page }) => {
    await page.goto("/book");
    await page.getByRole("radio", { name: /^Me\b/ }).check();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.locator("#symptoms").fill("heavy bleeding since this morning");
    await page.locator("#duration").selectOption("Today");
    await page.getByLabel("None of these").check();
    await choosePill(page, "Yes");
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Please get urgent care now");
  });

  test("E2E-15 missing answers show clear error messages", async ({ page }) => {
    await page.goto("/book");
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Choose who the consult is for.");
    await page.getByRole("radio", { name: /^Me\b/ }).check();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    const alert = page.getByRole("main").getByRole("alert");
    await expect(alert).toContainText("Tell us a little about what's going on.");
    await expect(alert).toContainText("Choose how long this has been going on.");
    await expect(alert).toContainText("None of these");
  });

  test("E2E-16 (DC-06, DC-07, DC-09) a full booking saves and shows the same price", async ({ page, context }) => {
    // Price on the profile page
    await page.goto("/doctors/dr-priya-raman");
    await expect(page.getByText("$59.00").first()).toBeVisible();

    await fillBooking(page, {
      clinicianId: "dr-priya-raman",
      name: "Whetū Tāne-Smith",
      email: "e2e.whetu@example.test",
    });
    // Same price at checkout, including GST, no booking fee
    await expect(page.getByText("$59.00").first()).toBeVisible();
    await expect(page.getByText(/GST · no booking fee/)).toBeVisible();
    await expect(page.getByText("Whetū Tāne-Smith").first()).toBeVisible();
    await payAndBook(page);
    await expect(page.getByRole("heading", { name: "You're booked" })).toBeVisible();
    await expect(page.getByText(/UC-[0-9A-F]{8}/)).toBeVisible();

    // The booking appears in My account for that email, with the macron name intact
    await loginAs(context, { role: "patient", name: "Whetū Tāne-Smith", email: "e2e.whetu@example.test" });
    await page.goto("/account");
    await expect(page.getByRole("heading", { name: "Kia ora, Whetū" })).toBeVisible();
    await expect(page.getByText("Dr Priya Raman")).toBeVisible();
    await expect(page.getByText("Whetū Tāne-Smith").first()).toBeVisible();
  });

  test("E2E-17 a booked time disappears from the clinician's free times", async ({ page }) => {
    await page.goto("/doctors/np-tom-walker");
    const firstTime = page.getByRole("link", { name: /· (video|phone)/ }).first();
    const href = (await firstTime.getAttribute("href"))!;
    const slotId = new URLSearchParams(href.split("?")[1]).get("slot")!;
    await book(page, { clinicianId: "np-tom-walker", slotId, consult: /Nurse practitioner consult/, email: "e2e.slot@example.test" });
    await page.goto("/doctors/np-tom-walker");
    await expect(page.locator(`a[href*="slot=${slotId}"]`)).toHaveCount(0);
  });

  test("E2E-18 (DC-08) two people booking the same last slot: only one succeeds", async ({ browser }) => {
    const a = await browser.newContext();
    const b = await browser.newContext();
    const pa = await a.newPage();
    const pb = await b.newPage();
    // Both pick the same time with Dr Leilani Faleolo
    await pa.goto("/doctors/dr-leilani-faleolo");
    const href = (await pa.getByRole("link", { name: /· (video|phone)/ }).first().getAttribute("href"))!;
    const slotId = new URLSearchParams(href.split("?")[1]).get("slot")!;

    await fillBooking(pa, { clinicianId: "dr-leilani-faleolo", slotId, email: "e2e.first@example.test" });
    await fillBooking(pb, { clinicianId: "dr-leilani-faleolo", slotId, email: "e2e.second@example.test" });

    await payAndBook(pa);
    await expect(pa.getByRole("heading", { name: "You're booked" })).toBeVisible();

    await payAndBook(pb);
    await expect(pb.getByRole("main").getByRole("alert")).toContainText("that time was just booked");
    await expect(pb.getByRole("heading", { name: "Choose a consult and time" })).toBeVisible();
    await a.close();
    await b.close();
  });
});
