// Records a narrated demo video of the site with Playwright.
//
//   npm run demo:video               build the app, reset a demo database, record
//   npm run demo:video -- --no-build reuse the existing production build in .next
//
// Output: ../demo/urcare-demo.webm (1280×720, VP8). All data is fictional seed data.
// The app runs on port 3200 against its own database (data/demo.db), so your dev data is untouched.

import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

const root = path.resolve(import.meta.dirname, "..");
const outDir = path.resolve(root, "..", "demo");
const outFile = path.join(outDir, "urcare-demo.webm");
const PORT = 3200;
const BASE = `http://localhost:${PORT}`;
const env = { ...process.env, DATABASE_FILE: "data/demo.db", NEXT_TELEMETRY_DISABLED: "1" };
const W = 1280;
const H = 720;

function step(label, cmd) {
  console.log(`▶ ${label}`);
  const r = spawnSync(cmd, { cwd: root, shell: true, env, stdio: "inherit" });
  if (r.status !== 0) throw new Error(`${label} failed`);
}

// ---------- Start a fresh copy of the app ----------
step("Reset demo database", "npm run db:reset --silent");
if (!process.argv.includes("--no-build")) step("Build", "npx next build");
console.log(`▶ Starting app on ${BASE}`);
const server = spawn(`npx next start -p ${PORT}`, { cwd: root, shell: true, env, stdio: "ignore" });
const stopServer = () => {
  if (process.platform === "win32") spawnSync(`taskkill /pid ${server.pid} /T /F`, { shell: true, stdio: "ignore" });
  else server.kill("SIGTERM");
};
process.on("exit", stopServer);
for (let i = 0; ; i++) {
  try {
    if ((await fetch(BASE)).ok) break;
  } catch {}
  if (i > 120) throw new Error("App did not start");
  await new Promise((r) => setTimeout(r, 500));
}

// ---------- Browser with recording, captions and a visible cursor ----------
fs.mkdirSync(outDir, { recursive: true });
const videoTmp = path.join(outDir, ".recording");
fs.rmSync(videoTmp, { recursive: true, force: true });

const browser = await chromium.launch({ slowMo: 40 });
const context = await browser.newContext({
  viewport: { width: W, height: H },
  recordVideo: { dir: videoTmp, size: { width: W, height: H } },
  locale: "en-NZ",
  timezoneId: "Pacific/Auckland",
});

// Overlay helpers injected into every page: caption bar, cursor, click ripple, title cards.
await context.addInitScript(() => {
  const css = `
    #demo-caption{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:2147483646;
      max-width:960px;background:rgba(10,69,65,.94);color:#fff;border-radius:14px;padding:12px 22px;
      font:600 20px/1.35 'Segoe UI',system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.25);
      pointer-events:none;transition:opacity .3s;text-align:center}
    #demo-caption small{display:block;font-weight:400;font-size:15px;opacity:.9;margin-top:3px}
    #demo-caption .step{display:inline-block;background:#f7d36b;color:#14211f;border-radius:99px;
      padding:1px 10px;font-size:13px;font-weight:800;margin-right:10px;vertical-align:2px}
    #demo-cursor{position:fixed;z-index:2147483647;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;
      background:rgba(224,168,0,.55);border:2px solid #fff;box-shadow:0 0 0 2px rgba(10,69,65,.6);pointer-events:none;
      transition:transform .12s;left:-50px;top:-50px}
    .demo-ripple{position:fixed;z-index:2147483646;width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;
      border:3px solid #e0a800;pointer-events:none;animation:demo-r .6s ease-out forwards}
    @keyframes demo-r{to{transform:scale(4);opacity:0}}
    #demo-card{position:fixed;inset:0;z-index:2147483645;display:flex;flex-direction:column;align-items:center;
      justify-content:center;background:linear-gradient(135deg,#0a4541,#12706a);color:#fff;text-align:center;
      font-family:'Segoe UI',system-ui,sans-serif}
    #demo-card h1{font-size:64px;margin:0 0 10px;font-weight:800}
    #demo-card p{font-size:24px;margin:6px 0;opacity:.95;max-width:900px}
    #demo-card .tag{margin-top:26px;background:#f7d36b;color:#14211f;border-radius:99px;padding:6px 18px;font-size:16px;font-weight:700}`;
  const mount = () => {
    if (document.getElementById("demo-style")) return;
    const style = Object.assign(document.createElement("style"), { id: "demo-style", textContent: css });
    document.head.appendChild(style);
    const cursor = Object.assign(document.createElement("div"), { id: "demo-cursor" });
    document.body.appendChild(cursor);
    const saved = sessionStorage.getItem("demo-cursor");
    if (saved) Object.assign(cursor.style, JSON.parse(saved));
    addEventListener("mousemove", (e) => {
      const pos = { left: `${e.clientX}px`, top: `${e.clientY}px` };
      Object.assign(cursor.style, pos);
      sessionStorage.setItem("demo-cursor", JSON.stringify(pos));
    }, true);
    addEventListener("mousedown", (e) => {
      const r = Object.assign(document.createElement("div"), { className: "demo-ripple" });
      Object.assign(r.style, { left: `${e.clientX}px`, top: `${e.clientY}px` });
      document.body.appendChild(r);
      cursor.style.transform = "scale(.75)";
      setTimeout(() => { r.remove(); cursor.style.transform = ""; }, 600);
    }, true);
  };
  window.__demo = {
    caption(step, title, sub) {
      mount();
      let el = document.getElementById("demo-caption");
      if (!el) document.body.appendChild((el = Object.assign(document.createElement("div"), { id: "demo-caption" })));
      el.innerHTML = `${step ? `<span class="step">${step}</span>` : ""}${title}${sub ? `<small>${sub}</small>` : ""}`;
      el.style.opacity = "1";
    },
    hideCaption() {
      const el = document.getElementById("demo-caption");
      if (el) el.style.opacity = "0";
    },
    card(title, lines, tag) {
      mount();
      document.getElementById("demo-card")?.remove();
      const el = Object.assign(document.createElement("div"), { id: "demo-card" });
      el.innerHTML = `<h1>${title}</h1>${lines.map((l) => `<p>${l}</p>`).join("")}${tag ? `<div class="tag">${tag}</div>` : ""}`;
      document.body.appendChild(el);
    },
    hideCard() {
      document.getElementById("demo-card")?.remove();
    },
  };
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", mount);
  else mount();
});

const page = await context.newPage();
const pause = (ms) => page.waitForTimeout(ms);
const caption = async (stepLabel, title, sub = "", hold = 2600) => {
  await page.evaluate(([s, t, u]) => window.__demo.caption(s, t, u), [stepLabel, title, sub]);
  await pause(hold);
};
const card = async (title, lines, tag, hold = 4000) => {
  await page.evaluate(([t, l, g]) => window.__demo.card(t, l, g), [title, lines, tag]);
  await pause(hold);
  await page.evaluate(() => window.__demo.hideCard());
};
const go = async (url) => {
  await page.goto(BASE + url);
  await page.waitForLoadState("networkidle");
};
const type = async (locator, text) => {
  await locator.click();
  await locator.pressSequentially(text, { delay: 55 });
};
const scrollBy = async (y) => {
  await page.mouse.wheel(0, y);
  await pause(900);
};
const pill = (text) =>
  page.locator("label", { has: page.locator("input[type=radio]") }).filter({ hasText: new RegExp(`^${text}$`) });

// ---------- The walkthrough ----------
console.log("▶ Recording walkthrough…");
await go("/");
await card("UrCare", ["See a NZ doctor online — and know the price before you book.", "A product walkthrough of the prototype"], "Demo · all people and data are fictional", 4500);

// 1. Home and search
await caption("1", "Start on the home page", "Emergency numbers and the demo notice are always visible at the top");
await scrollBy(250);
await scrollBy(-250);
await caption("2", "Search by specialty, doctor's name, suburb or city", "Macrons are optional — this works for every place name");
await type(page.getByLabel("Suburb or city"), "Wellington");
await pause(600);
await page.getByRole("button", { name: "Search" }).click();
await page.waitForURL(/\/doctors/);
await page.waitForLoadState("networkidle");
await caption("", "Results show registration, price, languages and the next free times", "Porirua appears too — it's in the Wellington region", 3200);
await scrollBy(420);
await page.getByRole("button", { name: /Remove filter/ }).first().click();
await pause(900);
await caption("", "Remove a filter to see every clinician, then sort by price");
await page.getByLabel("Sort by").selectOption("price");
await pause(1800);
await scrollBy(-300);

// 2. Profile
await go("/doctors/dr-priya-raman");
await caption("3", "Clinician profile", "Registration number, languages, interests, all-in GST-inclusive prices and free times", 3200);
await scrollBy(400);
await scrollBy(-400);

// 3. Safety stop
await go("/book?clinician=dr-priya-raman");
await caption("4", "Safety first: red-flag symptoms stop the booking", "Let's describe an emergency and see what happens");
await page.getByRole("radio", { name: /^Me\b/ }).click();
await page.getByRole("button", { name: "Continue" }).click();
await type(page.locator("#symptoms"), "Crushing chest pain since this morning");
await page.locator("#duration").selectOption("Today");
await page.getByLabel("None of these").click();
await pill("Not applicable").click();
await page.getByRole("button", { name: "Continue" }).click();
await pause(600);
await caption("", "The booking stops and shows 111 — nothing is booked or charged", "These rules also run on the server, so they can't be bypassed", 3800);

// 4. A real booking
await go("/book?clinician=dr-priya-raman");
await caption("5", "Now a normal booking with Dr Priya Raman", "Five short steps");
await page.getByRole("radio", { name: /^Me\b/ }).click();
await page.getByRole("button", { name: "Continue" }).click();
await type(page.locator("#symptoms"), "Itchy rash on both arms for a week");
await page.locator("#duration").selectOption("4 to 7 days");
await type(page.locator("#medications"), "Antihistamine as needed");
await page.getByLabel("None of these").click();
await pill("Not applicable").click();
await page.getByRole("button", { name: "Continue" }).click();
await caption("", "Pick a consult type and a free time");
await page.getByRole("radio", { name: /Standard consult/ }).click();
await page.locator("label:has(input[name=slot])").nth(2).click();
await pause(700);
await page.getByRole("button", { name: "Continue" }).click();
await caption("", "Details and consent", "AI-drafted notes are off unless the patient says yes");
await type(page.locator("#name"), "Mere Tāwhiri-Jones");
await type(page.locator("#email"), "mere.demo@example.test");
await type(page.locator("#phone"), "021 000 0000");
await pill("Yes, that's fine").click();
await pause(600);
await page.getByRole("button", { name: "Continue" }).click();
await caption("", "Check and pay — the same $59.00 shown on the profile, GST included", "Payment is a placeholder in this prototype", 3200);
await page.getByLabel(/I agree to the terms of service/).click();
await page.getByRole("button", { name: /^Pay \$/ }).click();
await page.getByRole("heading", { name: "You're booked" }).waitFor();
await caption("", "Booked — with a reference number and a link to the waiting room", "", 3200);

// 5. Patient account
await go("/sign-in?next=/account");
await caption("6", "Patients sign in to manage their consults", "Demo sign-in: any email and an 8+ character password");
await type(page.getByLabel("Email"), "mere.demo@example.test");
await type(page.getByLabel("Password", { exact: true }), "demo-pass-123");
await page.getByRole("button", { name: "Sign in" }).click();
await page.waitForURL(/\/account$/);
await page.waitForLoadState("networkidle");
await caption("", "The new booking is here — with Reschedule and Cancel", "", 3000);
await caption("", "Consent can be changed any time", "Turning AI off also applies to upcoming consults");
await page.getByRole("switch", { name: "AI-drafted notes and summaries" }).click();
await page.getByText("Saved").waitFor();
await pause(1500);
await page.getByRole("button", { name: "Sign out" }).click();
await page.waitForURL(`${BASE}/`);

// 6. Clinician portal
await go("/sign-in?role=clinician");
await caption("7", "Clinicians sign in with two-step verification");
await type(page.getByLabel("Work email"), "clinician.demo@example.test");
await type(page.getByLabel("Password", { exact: true }), "demo-pass-123");
await page.getByRole("button", { name: "Sign in" }).click();
await type(page.getByLabel("Verification code"), "123456");
await page.getByRole("button", { name: "Verify and sign in" }).click();
await page.waitForURL(/\/clinician$/);
await page.waitForLoadState("networkidle");
await caption("", "Today's queue", "Waiting patients, interpreter requests and consent flags at a glance", 3200);
await page.getByRole("row", { name: /Ana Lopez-Hēmi/ }).getByRole("link").click();
await page.waitForLoadState("networkidle");
await caption("8", "The consult workspace", "The patient's own words, plus an AI draft clearly marked for checking", 3200);
await type(page.locator("#notes"), "S: dysuria 1/7, no fever, no flank pain.");
await page.getByRole("button", { name: "Save notes" }).click();
await page.getByText("Notes saved.").waitFor();
await pause(900);
await page.getByRole("tab", { name: "Patient summary" }).click();
await caption("", "A summary can't be sent until the clinician approves it", "The placeholder must be replaced, and Send stays disabled");
await page.locator("#summary").fill("");
await type(page.locator("#summary"), "We talked about your urinary symptoms. Your clinician has sent a prescription to your pharmacy.");
await type(page.locator("#steps"), "Drink plenty of water");
await pause(600);
await page.getByRole("button", { name: /approve/ }).click();
await page.getByText("Approved — ready to send").waitFor();
await caption("", "Approved — now it can be sent to the patient");
await page.getByRole("button", { name: "Send to patient" }).click();
await page.getByText("Sent to the patient.").waitFor();
await pause(1200);
await page.getByRole("button", { name: "Complete consult" }).click();
await page.waitForURL(/\/clinician$/);
await page.waitForLoadState("networkidle");

// 7. Audit log
await go("/clinician/audit");
await caption("9", "Every view and change of health information is in the audit log", "Who, what and when — never the clinical details themselves", 3800);

await card(
  "UrCare",
  ["Price first · Your language · Back to your GP", "Safety checks on the server · Approve before send · Full audit trail"],
  "Prototype — not for real patients",
  4500,
);

// ---------- Save ----------
const video = page.video();
await context.close(); // finishes writing the recording
fs.rmSync(outFile, { force: true });
await video.saveAs(outFile); // must happen before the browser closes
await browser.close();
stopServer();
fs.rmSync(videoTmp, { recursive: true, force: true });
console.log(`\nVideo: ${outFile}`);
process.exit(0);
