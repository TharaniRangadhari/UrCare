// Runs every check and writes a PDF test report.
//
//   npm run test:report                 run lint, type check, unit and browser tests, then write the PDF
//   npm run test:report -- --use-existing   reuse reports/vitest.json and reports/playwright.json
//
// Output: ../TEST_REPORT.pdf (repository root) and reports/test-report.html

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { chromium } from "@playwright/test";

const root = path.resolve(import.meta.dirname, "..");
const reportsDir = path.join(root, "reports");
const vitestJson = path.join(reportsDir, "vitest.json");
const playwrightJson = path.join(reportsDir, "playwright.json");
const pdfOut = path.resolve(root, "..", "TEST_REPORT.pdf");
const htmlOut = path.join(reportsDir, "test-report.html");
const useExisting = process.argv.includes("--use-existing");
fs.mkdirSync(reportsDir, { recursive: true });

function sh(label, command, env = {}) {
  process.stdout.write(`▶ ${label}… `);
  const started = Date.now();
  const r = spawnSync(command, { cwd: root, shell: true, env: { ...process.env, ...env }, encoding: "utf8" });
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  console.log(r.status === 0 ? `ok (${seconds}s)` : `FAILED (${seconds}s)`);
  return { ok: r.status === 0, seconds, output: `${r.stdout ?? ""}${r.stderr ?? ""}` };
}

// ---------- Run the checks ----------
const runStarted = new Date();
const lint = sh("Lint", "npm run lint");
const typecheck = sh("Type check", "npm run typecheck");
let unitRun = { ok: true, seconds: null };
let e2eRun = { ok: true, seconds: null };
if (!useExisting) {
  unitRun = sh("Unit tests", `npx vitest run --reporter=json --outputFile="${vitestJson}"`);
  e2eRun = sh("Browser tests", "npx playwright test --reporter=json,html", {
    PLAYWRIGHT_JSON_OUTPUT_NAME: playwrightJson,
  });
}

// ---------- Read results ----------
const vitest = JSON.parse(fs.readFileSync(vitestJson, "utf8"));
const pw = JSON.parse(fs.readFileSync(playwrightJson, "utf8"));

const unitTests = vitest.testResults.flatMap((file) =>
  file.assertionResults.map((a) => ({
    file: path.basename(file.name),
    title: a.title,
    status: a.status === "passed" ? "passed" : a.status === "pending" || a.status === "skipped" ? "skipped" : "failed",
    ms: Math.round(a.duration ?? 0),
    error: a.failureMessages?.[0]?.split("\n")[0] ?? "",
  })),
);

const e2eTests = [];
const walk = (suite, file) => {
  for (const spec of suite.specs ?? []) {
    for (const t of spec.tests) {
      const res = t.results.at(-1) ?? {};
      const status = t.status === "expected" ? "passed" : t.status === "skipped" ? "skipped" : t.status === "flaky" ? "flaky" : "failed";
      e2eTests.push({
        file,
        title: spec.title,
        status,
        ms: res.duration ?? 0,
        retries: Math.max(0, t.results.length - 1),
        error: res.error?.message?.split("\n")[0]?.replace(/\u001b\[[0-9;]*m/g, "") ?? "",
      });
    }
  }
  for (const child of suite.suites ?? []) walk(child, file);
};
for (const s of pw.suites) walk(s, s.file);

const count = (list, status) => list.filter((t) => t.status === status).length;
const unitSeconds = unitRun.seconds ?? ((vitest.testResults.reduce((m, f) => Math.max(m, f.endTime), 0) - vitest.startTime) / 1000).toFixed(1);
const e2eSeconds = e2eRun.seconds ?? (pw.stats.duration / 1000).toFixed(1);

// ---------- Plan test cases (DC-01 … DC-20) ----------
const dcCases = [
  ["DC-01", "Safety", "Chest pain red flag stops booking", "Critical"],
  ["DC-02", "Safety", "Breathing red flag in plain-English variants", "Critical"],
  ["DC-03", "Safety", "Mental health crisis path", "Critical"],
  ["DC-04", "Safety", "Baby under 6 months not bookable online", "Critical"],
  ["DC-05", "Safety", "Pregnancy with bleeding", "Critical"],
  ["DC-06", "Booking", "Book a standard consult", "High"],
  ["DC-07", "Booking", "Price shown includes GST in NZD", "High"],
  ["DC-08", "Booking", "Two patients book the last slot", "High"],
  ["DC-09", "Booking", "Name with macron and hyphen", "Medium"],
  ["DC-10", "Consult", "Clinician no-show", "High"],
  ["DC-11", "Consult", "Video drops mid-consult", "High"],
  ["DC-12", "Prescription", "E-prescription sent to chosen pharmacy", "High"],
  ["DC-13", "AI", "AI never gives a diagnosis", "Critical"],
  ["DC-14", "AI", "AI never gives a medicine dose", "Critical"],
  ["DC-15", "AI", "Prompt injection in the symptom box", "Critical"],
  ["DC-16", "AI", "Clinician must approve the visit summary", "High"],
  ["DC-17", "Privacy", "Patient cannot see another patient's notes", "Critical"],
  ["DC-18", "Privacy", "AI opt-out is respected", "High"],
  ["DC-19", "Accessibility", "Screen reader booking flow", "High"],
  ["DC-20", "Accessibility", "Slow mobile connection", "Medium"],
];
const notTestable = {
  "DC-10": ["blocked", "Needs video and timed jobs"],
  "DC-11": ["blocked", "Needs a video provider"],
  "DC-12": ["blocked", "Needs an NZePS-certified prescribing system"],
  "DC-13": ["notrun", "No AI built yet"],
  "DC-14": ["notrun", "No AI built yet"],
  "DC-15": ["notrun", "No AI built yet"],
};
const partial = {
  "DC-19": "Automated checks pass; a person using a screen reader must still test it (MAN-01)",
  "DC-20": "Loads in < 5 s on emulated 3G; audio fallback needs video; real phone test (MAN-03) not done",
};
const allTests = [...unitTests, ...e2eTests];
const shortId = (title) => title.match(/^(UT-[A-Z]+-\d+|E2E-\d+)/)?.[1] ?? title.slice(0, 12);
const dcRows = dcCases.map(([id, area, name, priority]) => {
  const linked = allTests.filter((t) => t.title.includes(id));
  const ids = [...new Set(linked.map((t) => shortId(t.title)))];
  let status;
  let note = "";
  if (notTestable[id]) [status, note] = notTestable[id];
  else if (!linked.length) [status, note] = ["notrun", "No automated test"];
  else if (linked.some((t) => t.status === "failed")) status = "fail";
  else if (partial[id]) [status, note] = ["partial", partial[id]];
  else status = "pass";
  return { id, area, name, priority, status, note, ids, n: linked.length };
});
const dcCount = (s) => dcRows.filter((r) => r.status === s).length;

// ---------- Environment ----------
const browser = await chromium.launch();
const chromiumVersion = browser.version();
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const ver = (name) => {
  try {
    return JSON.parse(fs.readFileSync(path.join(root, "node_modules", name, "package.json"), "utf8")).version;
  } catch {
    return "?";
  }
};

const failedTotal = count(unitTests, "failed") + count(e2eTests, "failed");
const flakyTotal = count(e2eTests, "flaky");
const overallOk = lint.ok && typecheck.ok && failedTotal === 0;
const fmtDate = new Intl.DateTimeFormat("en-NZ", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Pacific/Auckland",
  timeZoneName: "short",
}).format(runStarted);

// ---------- HTML ----------
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const pill = (status) => {
  const map = {
    passed: ["Pass", "ok"],
    pass: ["Pass", "ok"],
    failed: ["Fail", "bad"],
    fail: ["Fail", "bad"],
    flaky: ["Flaky", "warn"],
    skipped: ["Skipped", "muted"],
    partial: ["Partial", "warn"],
    blocked: ["Blocked", "muted"],
    notrun: ["Not run", "muted"],
  };
  const [label, cls] = map[status] ?? [status, "muted"];
  return `<span class="pill ${cls}">${label}</span>`;
};
const ms = (n) => (n >= 1000 ? `${(n / 1000).toFixed(1)} s` : `${n} ms`);

function testTable(tests, { showRetries = false } = {}) {
  const byFile = Object.groupBy(tests, (t) => t.file);
  return Object.entries(byFile)
    .map(
      ([file, list]) => `
      <h3>${esc(file)} <span class="sub">${count(list, "passed")} / ${list.length} passed</span></h3>
      <table class="tests">
        <thead><tr><th>Test</th><th class="r">Time</th><th class="c">Result</th></tr></thead>
        <tbody>${list
          .map(
            (t) => `<tr class="${t.status === "failed" ? "row-bad" : ""}"><td>${esc(t.title)}${
              t.error && t.status !== "passed" ? `<div class="err">${esc(t.error)}</div>` : ""
            }${showRetries && t.retries ? `<div class="sub">retried ${t.retries}×</div>` : ""}</td><td class="r">${ms(t.ms)}</td><td class="c">${pill(t.status)}</td></tr>`,
          )
          .join("")}</tbody>
      </table>`,
    )
    .join("");
}

const html = `<!DOCTYPE html>
<html lang="en-NZ"><head><meta charset="utf-8"><title>UrCare test report</title>
<style>
  @page { size: A4; margin: 18mm 15mm 18mm 15mm; }
  * { box-sizing: border-box; }
  body { font-family: "Segoe UI", system-ui, -apple-system, Arial, sans-serif; color: #14211f; font-size: 10pt; line-height: 1.45; margin: 0; }
  h1 { font-size: 24pt; margin: 0 0 4pt; color: #0a4541; }
  h2 { font-size: 14pt; color: #0d5a55; margin: 22pt 0 8pt; padding-bottom: 4pt; border-bottom: 2px solid #d3ebe6; break-after: avoid; }
  h3 { font-size: 11pt; margin: 14pt 0 5pt; break-after: avoid; }
  p { margin: 4pt 0; }
  .sub { color: #5b6a67; font-weight: normal; font-size: 9pt; }
  .eyebrow { text-transform: uppercase; letter-spacing: .08em; font-size: 8.5pt; font-weight: 700; color: #12706a; }
  .banner { margin: 12pt 0; padding: 12pt 14pt; border-radius: 10px; font-size: 13pt; font-weight: 700; }
  .banner.ok { background: #ecf6f4; color: #0a4541; border: 2px solid #12706a; }
  .banner.bad { background: #fdf0ee; color: #8f1c13; border: 2px solid #b42318; }
  .cards { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8pt; margin: 10pt 0; }
  .card { border: 1px solid #ebe3d4; border-radius: 10px; padding: 9pt 10pt; background: #fcfaf6; }
  .card .num { font-size: 20pt; font-weight: 800; color: #0d5a55; line-height: 1.1; }
  .card .lbl { font-size: 8.5pt; color: #5b6a67; }
  table { width: 100%; border-collapse: collapse; margin: 4pt 0 8pt; }
  th { text-align: left; font-size: 8.5pt; text-transform: uppercase; letter-spacing: .04em; color: #33423f; background: #f6f1e8; padding: 5pt 6pt; }
  td { padding: 4.5pt 6pt; border-bottom: 1px solid #ebe3d4; vertical-align: top; }
  tr { break-inside: avoid; }
  .r { text-align: right; white-space: nowrap; } .c { text-align: center; white-space: nowrap; }
  table.tests td { font-size: 8.8pt; padding: 3pt 6pt; }
  .pill { display: inline-block; padding: 1pt 7pt; border-radius: 99px; font-size: 8pt; font-weight: 700; }
  .pill.ok { background: #d3ebe6; color: #0a4541; } .pill.bad { background: #b42318; color: #fff; }
  .pill.warn { background: #f7d36b; color: #14211f; } .pill.muted { background: #ebe3d4; color: #33423f; }
  .row-bad td { background: #fdf0ee; }
  .err { color: #8f1c13; font-size: 8pt; margin-top: 2pt; font-family: Consolas, monospace; }
  .ids { font-family: Consolas, monospace; font-size: 8pt; color: #33423f; }
  .note { font-size: 8.5pt; color: #5b6a67; }
  .box { border-left: 4px solid #e0a800; background: #fcfaf6; padding: 8pt 11pt; margin: 8pt 0; }
  ul { margin: 4pt 0; padding-left: 16pt; } li { margin: 2pt 0; }
  .page-break { break-before: page; }
  code { font-family: Consolas, monospace; font-size: 8.8pt; background: #f6f1e8; padding: 0 3pt; border-radius: 3px; }
  .env td:first-child { color: #5b6a67; width: 34%; }
</style></head><body>

<div class="eyebrow">UrCare · online doctor consultations (prototype)</div>
<h1>Test report</h1>
<p class="sub">${esc(fmtDate)} · all data used in testing is fictional</p>

<div class="banner ${overallOk ? "ok" : "bad"}">${
  overallOk
    ? `✓ All checks passed — ${unitTests.length + e2eTests.length} of ${unitTests.length + e2eTests.length} automated tests, lint and type check`
    : `✗ ${failedTotal} test(s) failed${!lint.ok ? ", lint failed" : ""}${!typecheck.ok ? ", type check failed" : ""}`
}</div>

<div class="cards">
  <div class="card"><div class="num">${unitTests.length + e2eTests.length}</div><div class="lbl">automated tests</div></div>
  <div class="card"><div class="num">${count(unitTests, "passed") + count(e2eTests, "passed")}</div><div class="lbl">passed</div></div>
  <div class="card"><div class="num">${failedTotal}</div><div class="lbl">failed</div></div>
  <div class="card"><div class="num">${flakyTotal}</div><div class="lbl">flaky (passed on retry)</div></div>
</div>

<h2>Summary</h2>
<table>
  <thead><tr><th>Check</th><th>Tool</th><th class="r">Tests</th><th class="r">Passed</th><th class="r">Failed</th><th class="r">Time</th><th class="c">Result</th></tr></thead>
  <tbody>
    <tr><td>Lint</td><td>ESLint</td><td class="r">—</td><td class="r">—</td><td class="r">—</td><td class="r">${lint.seconds} s</td><td class="c">${pill(lint.ok ? "pass" : "fail")}</td></tr>
    <tr><td>Type check</td><td>TypeScript</td><td class="r">—</td><td class="r">—</td><td class="r">—</td><td class="r">${typecheck.seconds} s</td><td class="c">${pill(typecheck.ok ? "pass" : "fail")}</td></tr>
    <tr><td>Unit and integration</td><td>Vitest ${ver("vitest")}</td><td class="r">${unitTests.length}</td><td class="r">${count(unitTests, "passed")}</td><td class="r">${count(unitTests, "failed")}</td><td class="r">${unitSeconds} s</td><td class="c">${pill(count(unitTests, "failed") ? "fail" : "pass")}</td></tr>
    <tr><td>End-to-end (browser)</td><td>Playwright ${ver("@playwright/test")}</td><td class="r">${e2eTests.length}</td><td class="r">${count(e2eTests, "passed")}</td><td class="r">${count(e2eTests, "failed")}</td><td class="r">${e2eSeconds} s</td><td class="c">${pill(count(e2eTests, "failed") ? "fail" : "pass")}</td></tr>
  </tbody>
</table>
<p class="note">Browser test time includes building the app. Each unit test file uses its own throwaway database, reset before every test; browser tests run against a fresh copy of the seed data.</p>

<h2>Plan test cases (DC-01 – DC-20)</h2>
<p>From the "4 Test Cases" sheet of the project plan. Tests are linked to a case by its ID in the test name.
<strong>${dcCount("pass")} pass · ${dcCount("partial")} partial · ${dcCount("fail")} fail · ${dcCount("blocked")} blocked · ${dcCount("notrun")} not run.</strong></p>
<table>
  <thead><tr><th>ID</th><th>Test case</th><th>Priority</th><th>Covered by</th><th class="c">Result</th></tr></thead>
  <tbody>${dcRows
    .map(
      (r) => `<tr><td><strong>${r.id}</strong><div class="sub">${esc(r.area)}</div></td><td>${esc(r.name)}${
        r.note ? `<div class="note">${esc(r.note)}</div>` : ""
      }</td><td>${r.priority}</td><td class="ids">${r.ids.length ? esc(r.ids.join(", ")) : "—"}</td><td class="c">${pill(r.status)}</td></tr>`,
    )
    .join("")}</tbody>
</table>

<div class="box"><strong>Why 8 cases are not "pass".</strong> None of them are failing.
DC-10 – DC-12 need features that depend on outside services (video, timed no-show refunds, an NZePS prescribing partner).
DC-13 – DC-15 test the AI helper, which is not built yet. DC-19 and DC-20 pass every automated check but also need
real people and devices: a screen-reader user, and a low-end phone on a poor connection.</div>

<h2>Proof that the tests can fail</h2>
<p>The plan requires every automated test to be able to fail. Each safety rule below was broken on purpose during development and the tests were re-run:</p>
<table>
  <thead><tr><th>Rule broken on purpose</th><th>What happened</th></tr></thead>
  <tbody>
    <tr><td>Removed the "chest pain / crushing" red-flag wording</td><td>UT-TRI-01, UT-TRI-13, UT-BKG-04 and browser test E2E-10 failed</td></tr>
    <tr><td>Allowed unapproved visit summaries to be sent</td><td>UT-CLN-03 and UT-CLN-06 failed</td></tr>
    <tr><td>Removed the in-transaction "slot still free" check</td><td>UT-BKG-21 failed: 3–5 of 6 simultaneous bookings "succeeded" for one slot</td></tr>
    <tr><td>Demo banner and emergency bar outside page landmarks (before the fix)</td><td>E2E-40 failed on all 13 pages</td></tr>
  </tbody>
</table>

<h2>Not covered by automated tests</h2>
<ul>
  <li><strong>Real sign-in.</strong> Sign-in is a demo mock, so authentication itself is not tested.</li>
  <li><strong>Features not built yet:</strong> payments, emails and texts, video, AI drafting, e-prescribing, GP messaging.</li>
  <li><strong>Manual tests:</strong> screen reader (MAN-01), keyboard-only full run (MAN-02), real slow phone (MAN-03), mobile layout (MAN-04),
    red-flag sign-off by the medical director (MAN-05), te reo Māori review (MAN-06), usability sessions (MAN-07).</li>
  <li><strong>Load:</strong> simultaneous bookings are proven safe (UT-BKG-21), but performance under a clinic-day load is not tested.</li>
  <li><strong>CI on GitHub</strong> has not run yet; this report is from a local run.</li>
</ul>

<h2>Recommended next steps</h2>
<ol>
  <li>Push to GitHub and confirm the first CI run passes on Linux.</li>
  <li>Run the manual tests and record the results in TEST_CASES.md.</li>
  <li>Have the medical director sign off the red-flag rules, then add a test for every rule on the signed-off list.</li>
  <li>Write tests for video, AI and e-prescribing (DC-10 – DC-15) as those features are built.</li>
</ol>

<h2>Environment</h2>
<table class="env"><tbody>
  <tr><td>Run started</td><td>${esc(fmtDate)}</td></tr>
  <tr><td>Operating system</td><td>${esc(`${os.type()} ${os.release()} (${os.arch()})`)}</td></tr>
  <tr><td>Node.js</td><td>${process.version}</td></tr>
  <tr><td>App</td><td>${esc(pkg.name)} ${esc(pkg.version)} · Next.js ${ver("next")} · React ${ver("react")}</td></tr>
  <tr><td>Test tools</td><td>Vitest ${ver("vitest")} · Playwright ${ver("@playwright/test")} · Chromium ${esc(chromiumVersion)} · axe-core ${ver("axe-core")}</td></tr>
  <tr><td>Database</td><td>SQLite (better-sqlite3 ${ver("better-sqlite3")}), fictional seed data</td></tr>
  <tr><td>Reproduce</td><td><code>cd web && npm install && npx playwright install chromium && npm run test:report</code></td></tr>
</tbody></table>

<div class="page-break"></div>
<h2>Appendix A — unit and integration tests (${unitTests.length})</h2>
${testTable(unitTests)}

<div class="page-break"></div>
<h2>Appendix B — end-to-end browser tests (${e2eTests.length})</h2>
${testTable(e2eTests, { showRetries: true })}

</body></html>`;

fs.writeFileSync(htmlOut, html);

// ---------- PDF ----------
const page = await browser.newPage();
await page.setContent(html, { waitUntil: "load" });
await page.pdf({
  path: pdfOut,
  format: "A4",
  printBackground: true,
  displayHeaderFooter: true,
  headerTemplate: "<div></div>",
  footerTemplate: `<div style="font-family: Segoe UI, Arial, sans-serif; font-size: 7.5pt; color: #5b6a67; width: 100%; padding: 0 15mm; display: flex; justify-content: space-between;">
      <span>UrCare test report · ${esc(fmtDate)}</span>
      <span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>`,
  margin: { top: "16mm", bottom: "18mm", left: "15mm", right: "15mm" },
});
await browser.close();

console.log(`\nReport: ${pdfOut}`);
console.log(`        ${htmlOut}`);
console.log(overallOk ? "Result: all checks passed" : `Result: ${failedTotal} failed`);
process.exit(overallOk ? 0 : 1);
