import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { CLINICIAN, WHETU, loginAs } from "./helpers";

// Automated accessibility checks with axe-core: WCAG 2.1 A/AA rules plus axe's best-practice
// rules (e.g. all content inside landmarks). Any finding, of any severity, fails the test.
// Automated tools find only part of the problems; the plan still requires manual
// screen-reader testing with real users (DC-19, MAN-01).
async function axeFindings(page: Page) {
  await page.waitForLoadState("networkidle");
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"])
    .analyze();
  return results.violations.map(
    (v) => `[${v.impact}] ${v.id}: ${v.help} (${v.nodes.length}) e.g. ${v.nodes[0]?.target.join(" ")}`,
  );
}

const publicPages = [
  "/",
  "/doctors",
  "/doctors/dr-aroha-ngata",
  "/how-it-works",
  "/ai-and-privacy",
  "/book",
  "/sign-in",
  "/consult/apt-1042",
];

for (const path of publicPages) {
  test(`E2E-40 (DC-19) no accessibility findings on ${path}`, async ({ page }) => {
    await page.goto(path);
    expect(await axeFindings(page)).toEqual([]);
  });
}

for (const path of ["/account", "/account/visits/apt-0981"]) {
  test(`E2E-40 (DC-19) no accessibility findings on ${path} (patient)`, async ({ page, context }) => {
    await loginAs(context, WHETU);
    await page.goto(path);
    await expect(page.getByRole("main").getByRole("heading").first()).toBeVisible();
    expect(await axeFindings(page)).toEqual([]);
  });
}

for (const path of ["/clinician", "/clinician/consults/apt-1043", "/clinician/audit"]) {
  test(`E2E-40 (DC-19) no accessibility findings on ${path} (clinician)`, async ({ page, context }) => {
    await loginAs(context, CLINICIAN);
    await page.goto(path);
    await expect(page.getByRole("main").getByRole("heading").first()).toBeVisible();
    expect(await axeFindings(page)).toEqual([]);
  });
}

test("E2E-41 (DC-20, partial) the booking page loads quickly on a slow connection", async ({ page, context }) => {
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  // Roughly "Fast 3G": 1.6 Mbps down, 750 kbps up, 150 ms latency
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 150,
    downloadThroughput: (1.6 * 1024 * 1024) / 8,
    uploadThroughput: (750 * 1024) / 8,
  });
  const start = Date.now();
  await page.goto("/book", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Who is this consult for?" })).toBeVisible();
  expect(Date.now() - start).toBeLessThan(5_000);
});

test("E2E-42 (DC-19) keyboard only: skip link, search, and the first booking steps", async ({ page }) => {
  await page.goto("/");

  // The first Tab reaches the "Skip to content" link, and it moves focus past the header.
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to content" });
  await expect(skip).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#main$/);

  // Search with the keyboard: focus the suburb field, type, press Enter.
  await page.getByLabel("Suburb or city").focus();
  await page.keyboard.type("Riccarton");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/place=Riccarton/);
  await expect(page.getByRole("article")).toHaveCount(1);

  // Booking: choose "Me" and continue without a mouse.
  await page.goto("/book");
  const me = page.getByRole("radio", { name: /^Me\b/ });
  await me.focus();
  await page.keyboard.press("Space");
  await expect(me).toBeChecked();
  await page.getByRole("button", { name: "Continue" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "What's going on?" })).toBeFocused();

  // Pill-style choices (hidden radios) work with the keyboard too.
  const notApplicable = page.getByRole("radio", { name: "Not applicable" });
  await notApplicable.focus();
  await page.keyboard.press("Space");
  await expect(notApplicable).toBeChecked();

  // Every interactive element reached by Tab shows a visible focus indicator.
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press("Tab");
    const outline = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return "none";
      const target = el.matches("input.sr-only") ? (el.closest("label") as HTMLElement) : el;
      const s = getComputedStyle(target);
      return s.outlineStyle !== "none" && s.outlineWidth !== "0px" ? "visible" : `none on ${el.tagName}#${el.id}`;
    });
    expect(outline).toBe("visible");
  }
});
