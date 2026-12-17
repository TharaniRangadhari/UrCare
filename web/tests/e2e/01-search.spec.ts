import { expect, test } from "@playwright/test";

test.describe("Home and clinician search", () => {
  test("E2E-01 home page shows the search, demo banner and emergency numbers", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Find a NZ doctor online today");
    await expect(page.getByRole("region", { name: "Demo notice" })).toContainText("fictional");
    await expect(page.getByRole("link", { name: "111" }).first()).toHaveAttribute("href", "tel:111");
    await expect(page.getByRole("link", { name: "1737" }).first()).toHaveAttribute("href", "tel:1737");
    await expect(page.getByRole("search", { name: "Find a clinician" })).toBeVisible();
  });

  test("E2E-02 searching a suburb without macrons opens the results page", async ({ page }) => {
    await page.goto("/");
    await page.getByLabel("Suburb or city").fill("otahuhu");
    await page.getByRole("button", { name: "Search" }).click();
    await expect(page).toHaveURL(/\/doctors\?place=otahuhu/);
    await expect(page.getByRole("article")).toHaveCount(1);
    await expect(page.getByRole("article")).toContainText("Dr Sione Taufa");
  });

  test("E2E-03 popular specialty links filter the list; filter chips can be removed", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Paediatrics" }).click();
    await expect(page).toHaveURL(/q=Paediatrics/);
    await expect(page.getByRole("article")).toHaveCount(1);
    await page.getByRole("button", { name: /Remove filter Specialty: Paediatrics/ }).click();
    await expect(page.getByRole("article")).toHaveCount(6);
    await expect(page).toHaveURL(/\/doctors$/);
  });

  test("E2E-04 name search and 'no results' message", async ({ page }) => {
    await page.goto("/doctors");
    await page.getByLabel("Doctor's name").fill("Dr Ngata");
    await expect(page.getByRole("article")).toHaveCount(1);
    await page.getByLabel("Doctor's name").fill("Nobody Here");
    await expect(page.getByText("No clinicians match that search")).toBeVisible();
    await page.getByRole("button", { name: "Show all clinicians" }).click();
    await expect(page.getByRole("article")).toHaveCount(6);
  });

  test("E2E-05 sort by lowest price puts a nurse practitioner first", async ({ page }) => {
    await page.goto("/doctors");
    await page.getByLabel("Sort by").selectOption("price");
    await expect(page.getByRole("article").first()).toContainText("Nurse Practitioner");
    await expect(page.getByRole("article").first()).toContainText("$45.00");
  });

  test("E2E-06 a clinician profile shows registration, price and free times", async ({ page }) => {
    await page.goto("/doctors/dr-priya-raman");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Dr Priya Raman");
    await expect(page.getByText(/Registered · Medical Council/).first()).toBeVisible();
    await expect(page.getByText("MC-00003-TEST")).toBeVisible();
    await expect(page.getByText("$59.00").first()).toBeVisible();
    await expect(page.getByRole("link", { name: /· video/ }).first()).toBeVisible();
  });

  test("E2E-07 How it works includes the price list", async ({ page }) => {
    await page.goto("/how-it-works#prices");
    for (const price of ["$59.00", "$45.00", "$99.00", "$39.00"]) {
      await expect(page.locator("#prices").getByText(price)).toBeVisible();
    }
  });

  test("E2E-08 an unknown page shows the not-found message", async ({ page }) => {
    const res = await page.goto("/no-such-page");
    expect(res?.status()).toBe(404);
    await expect(page.getByText("We couldn't find that page")).toBeVisible();
  });
});
