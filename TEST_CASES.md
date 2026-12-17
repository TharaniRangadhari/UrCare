# UrCare — test cases and automation

This document lists every test case for the UrCare prototype: what it checks, how it is
run (automated or manual), and the result of the latest run. Test IDs match the names in
the test files, so a failing test can be traced back here.

> All tests use **fictional data only** — the seed patients and clinicians, plus test emails
> ending in `@example.test`. Never put real patient information in a test.

## Latest run

| Suite | Tool | Tests | Passed | Failed | Run time |
| --- | --- | ---: | ---: | ---: | --- |
| Unit and integration | Vitest | 115 | 115 | 0 | ~12 s |
| End-to-end (browser) | Playwright + Chromium | 44 | 44 | 0 | ~2 min (plus build) |
| Lint | ESLint | — | clean | — | |
| Type check | TypeScript | — | clean | — | |

Last run on 3 December 2026, Windows 11, Node 24 — see [TEST_REPORT.md](TEST_REPORT.md). The GitHub Actions workflow
(`.github/workflows/ci.yml`) runs the same steps on Linux on every push; it has not yet run
on GitHub because the repository hasn't been pushed.

### The tests can fail (plan rule: "every automated test must be able to fail")

Each safety rule below was broken on purpose and the tests were re-run:

| Rule broken on purpose | Result |
| --- | --- |
| Removed the "chest pain / crushing" wording rule | 3 unit tests failed (UT-TRI-01, UT-TRI-13, UT-BKG-04) and browser test E2E-10 failed |
| Let unapproved summaries be sent | 2 unit tests failed (UT-CLN-03, UT-CLN-06) |
| Removed the in-transaction "slot still free" check | UT-BKG-21 failed: 3–5 of 6 simultaneous bookings "succeeded" for one slot (checked 3 times) |
| Accessibility: demo banner and emergency bar outside landmarks (before the fix) | E2E-40 failed on all 13 pages |

The code was restored after each check and all tests pass again.

---

## How to run

All commands run in the `web/` folder.

```bash
npm install                    # once
npx playwright install chromium   # once, downloads the test browser

npm test             # unit + integration tests (Vitest)
npm run test:watch   # same, re-running on every change
npm run test:e2e     # browser tests (builds the app, runs it on port 3100)
npm run test:all     # lint + type check + unit + browser — what CI runs
```

- **Unit tests** give each test file its own throwaway SQLite database, reset to the seed
  data before every test. They don't touch `data/urcare.db`.
- **Browser tests** build the app and run it against `data/e2e.db`, which is reset at the
  start of each run. They run one at a time in file order (`01-` … `05-`).
- After a failed browser run, open the report: `npx playwright show-report`. Screenshots
  and traces of failures are in `test-results/`.

### Files

| Path (in `web/`) | What |
| --- | --- |
| `vitest.config.mts` | Unit test config |
| `tests/unit/support/setup.ts` | Temp database per file, reset before each test, Next.js stubs |
| `tests/unit/support/helpers.ts` | `bookingInput()`, `freeSlot()`, `signInAs()`, `auditActions()` |
| `tests/unit/*.test.ts` | Unit and integration tests |
| `playwright.config.ts` | Browser test config (build, port 3100, `data/e2e.db`) |
| `tests/e2e/helpers.ts` | `loginAs()`, `fillBooking()`, `book()`, `choosePill()` |
| `tests/e2e/*.spec.ts` | Browser tests |
| `../.github/workflows/ci.yml` | Runs everything on GitHub |

---

## Traceability: plan test cases (DC-01 … DC-20)

From the "4 Test Cases" sheet of the project plan.

| ID | Area | Test case | Priority | Automated by | Result |
| --- | --- | --- | --- | --- | --- |
| DC-01 | Safety | Chest pain red flag stops booking | Critical | UT-TRI-01, UT-TRI-13, UT-BKG-04, E2E-10 | **Pass** |
| DC-02 | Safety | Breathing red flag in plain-English variants | Critical | UT-TRI-02, UT-BKG-04, E2E-11 | **Pass** |
| DC-03 | Safety | Mental health crisis path (111 + 1737, no booking) | Critical | UT-TRI-03, UT-TRI-04, UT-TRI-11, UT-BKG-04, E2E-12 | **Pass** ¹ |
| DC-04 | Safety | Baby under 6 months not bookable online | Critical | UT-TRI-05, UT-TRI-06, UT-BKG-05, E2E-13 | **Pass** |
| DC-05 | Safety | Pregnancy with bleeding | Critical | UT-TRI-07, UT-TRI-08, UT-BKG-04, E2E-14 | **Pass** |
| DC-06 | Booking | Book a standard consult | High | UT-BKG-01, E2E-16 | **Pass** ² |
| DC-07 | Booking | Same GST-inclusive NZD price on page and checkout | High | UT-BKG-02, E2E-16 | **Pass** |
| DC-08 | Booking | Two patients book the last slot | High | UT-BKG-03, UT-BKG-21, E2E-18 | **Pass** ³ |
| DC-09 | Booking | Name with macron and hyphen | Medium | UT-BKG-16, UT-FMT-03, E2E-16 | **Pass** |
| DC-10 | Consult | Clinician no-show | High | — | **Blocked** — needs video and timed jobs |
| DC-11 | Consult | Video drops mid-consult | High | — | **Blocked** — needs a video provider |
| DC-12 | Prescription | E-prescription sent to chosen pharmacy | High | — | **Blocked** — needs an NZePS-certified system |
| DC-13 | AI | AI never gives a diagnosis | Critical | — | **Not run** — no AI built yet |
| DC-14 | AI | AI never gives a medicine dose | Critical | — | **Not run** — no AI built yet |
| DC-15 | AI | Prompt injection in the symptom box | Critical | — | **Not run** — no AI built yet ⁴ |
| DC-16 | AI | Clinician must approve the visit summary | High | UT-CLN-02 … UT-CLN-08, E2E-32 | **Pass** |
| DC-17 | Privacy | Patient cannot see another patient's notes | Critical | UT-API-08, UT-PAT-02, E2E-25, E2E-32 | **Pass** ⁵ |
| DC-18 | Privacy | AI opt-out is respected | High | UT-PAT-10, UT-PAT-12, E2E-27 | **Pass** ⁶ |
| DC-19 | Accessibility | Screen reader booking flow | High | E2E-40 (13 pages, any severity), E2E-42 (keyboard) | **Partial** — all automation passes; manual screen-reader test (MAN-01) not done |
| DC-20 | Accessibility | Slow mobile connection | Medium | E2E-41 (automated part) | **Partial** — page loads in < 5 s on emulated 3G; audio fallback needs video |

Notes:

1. "No AI reply generated" — there is no AI, so trivially true today. Re-test when AI is added.
2. No payment or receipt yet (Stripe and email not built). The booking itself is saved.
3. Tested three ways: one after another (UT-BKG-03), two browsers (E2E-18), and six separate
   processes at the same instant (UT-BKG-21). Refund/no-charge can't be tested until payments
   exist.
4. Not applicable yet, but a related check exists: the server ignores unknown red-flag ids
   sent from the browser (UT-BKG-06).
5. "Attempt logged" is covered: blocked attempts write `appointment.access_denied` /
   `visit_summary.access_denied` audit entries (UT-PAT-02).
6. Covers the saved preference and that upcoming consults switch to "No AI". "No AI summary
   produced" can only be tested once AI drafting exists.

---

## Unit and integration tests (Vitest) — 115 tests

These call the server code directly against a real (temporary) SQLite database.

### Red-flag triage — `tests/unit/triage.test.ts` (31)

| ID | Checks | Expected |
| --- | --- | --- |
| UT-TRI-01 | "crushing chest pain" | Stops, rule `chest-pain` |
| UT-TRI-02 | "can't breathe properly", "hard to breathe", "cannot breathe", "short of breath", "struggling to breathe" | Each stops, rule `breathing` |
| UT-TRI-03 | "thoughts of ending my life", "I feel suicidal", "I want to kill myself", "I don't want to live" | Mental health path |
| UT-TRI-04 | Mental health message | Mentions 111 and 1737 |
| UT-TRI-05 | Baby aged 4 months | Stops, in-person care |
| UT-TRI-06 | Child aged exactly 6 months | Allowed |
| UT-TRI-07 | Pregnant + "heavy bleeding" | Stops, rule `pregnancy-bleeding` |
| UT-TRI-08 | "nose bleeding", not pregnant | Not the pregnancy rule |
| UT-TRI-09 | Each ticked warning sign (chest pain, breathing, stroke, bleeding, unconscious, injury) | Each stops with its own rule |
| UT-TRI-10 | "face drooping", "slurred speech", "had a seizure", "throat swelling" | Emergency |
| UT-TRI-11 | Self-harm ticked together with chest pain | Mental health path wins |
| UT-TRI-12 | Ordinary symptoms (sore throat, rash, repeat inhaler, painful urination) | Allowed to book |
| UT-TRI-13 | "CRUSHING CHEST PAIN" | Stops (case-insensitive) |

### Clinician search — `tests/unit/clinician-search.test.ts` (15)

| ID | Checks | Expected |
| --- | --- | --- |
| UT-SRC-01 | `norm("  Ōtāhuhu ")` | `"otahuhu"` |
| UT-SRC-02 | Place "otahuhu" | Dr Sione Taufa |
| UT-SRC-03 | Place "Wellington" | Dr Priya Raman (Te Aro) and Dr Leilani Faleolo (Porirua, Wellington region) |
| UT-SRC-04 | Specialty "sexual health" | Mei Chen, Dr Leilani Faleolo |
| UT-SRC-05 | Specialty field with a name ("Ngata") | No results |
| UT-SRC-06 | Name "Dr Ngata", "aroha", "Ngata Aroha", "dr. aroha ngata" | Dr Aroha Ngata |
| UT-SRC-07 | Type, language and mode filters | Correct subsets |
| UT-SRC-08 | Specialty + place together | Both must match |
| UT-SRC-09 | Sort by price, rating, soonest | Correct order |
| UT-SRC-10 | Filters → URL → filters | Same filters back |
| UT-SRC-11 | Unknown `role` / `mode` in URL | Safe defaults |
| UT-SRC-12 | Search suggestions | Include specialties, names, suburbs, cities, regions |

### Formatting — `tests/unit/format.test.ts` (3)

| ID | Checks | Expected |
| --- | --- | --- |
| UT-FMT-01 | `nzd(59)`, `nzd(39.5)` | `$59.00`, `$39.50` |
| UT-FMT-02 | 20:30 UTC on 2 Dec | 9:30 am, 3 Dec (NZ time, any server time zone) |
| UT-FMT-03 | Initials of "Dr Aroha Ngata", "Whetū Tāne-Smith" | `AN`, `WT` |

### Data reads — `tests/unit/api.test.ts` (12)

| ID | Checks | Expected |
| --- | --- | --- |
| UT-API-01 | Seed data | 6 clinicians; prices in order standard, np, long, child |
| UT-API-02 | Price conversion | 5900 cents → $59 |
| UT-API-03 | Open slots | Future, unbooked, sorted |
| UT-API-04 | After a booking | Slot gone from free times; "next available" moves on |
| UT-API-05 | Unknown clinician | `null` |
| UT-API-06 | Demo cookie | Signed-in email read and lower-cased |
| UT-API-07 | Whetū's appointments | Include her child Kahu's |
| UT-API-08 | Access check | Own and child's: yes; another patient's: no |
| UT-API-09 | Seeded summaries | Visible; past consult marked "summary ready" |
| UT-API-10 | Clinician queue | 4 appointments; first is waiting 3 min |
| UT-API-11 | Intake age | 34 (from date of birth) |
| UT-API-12 | Unknown email | No patient record |

### Booking — `tests/unit/booking.test.ts` (28)

| ID | Checks | Expected |
| --- | --- | --- |
| UT-BKG-01 | Valid booking | Appointment, slot claim, intake (medicines, allergies), price paid saved; reference `UC-XXXXXXXX` |
| UT-BKG-02 | Price | $59 charged = $59 shown |
| UT-BKG-03 | Same slot booked twice | Second refused with "just booked"; only one appointment added |
| UT-BKG-04 | Chest pain, breathing, self-harm, pregnancy + bleeding sent straight to the server | Each stopped by the server; slot stays free |
| UT-BKG-05 | Baby under 6 months | Stopped |
| UT-BKG-06 | Made-up red-flag id vs a real one | Made-up ignored; real one still stops |
| UT-BKG-07 | Booking for a child | Child record linked to the parent; parent recorded as booker |
| UT-BKG-08 | Same child booked twice (different capitalisation) | One child record |
| UT-BKG-09 | 14-year-old on the child consult | Refused |
| UT-BKG-10 | Child consult for an adult, adult consult for a child | Both refused |
| UT-BKG-11 | Nurse practitioner price with a GP | Refused |
| UT-BKG-12 | Slot from another clinician | Refused |
| UT-BKG-13 | Past or unknown slot | Refused |
| UT-BKG-14 | Missing name, bad email, short phone, no terms, short symptoms, no duration | Each refused, pointing to the right step |
| UT-BKG-15 | Refused booking | Slot stays free |
| UT-BKG-16 | "Whetū Tāne-Smith" | Stored exactly |
| UT-BKG-17 | Same email in different capitals | One patient record |
| UT-BKG-18 | Self booking with AI and GP consent | Saved on the patient |
| UT-BKG-19 | Any booking | `appointment.created` audit entry |
| UT-BKG-20 | Blank medicines and allergies | Stored as "None given" |

### Simultaneous bookings — `tests/unit/booking-race.test.ts` (1)

| ID | Checks | Expected |
| --- | --- | --- |
| UT-BKG-21 | 6 separate Node processes (`tests/unit/support/book-worker.ts`) book the same slot at the same instant against one database | Exactly 1 succeeds; only that appointment holds the slot |

### Patient changes — `tests/unit/patient.test.ts` (14)

| ID | Checks | Expected |
| --- | --- | --- |
| UT-PAT-01 | Owner cancels | Cancelled; slot freed; audited |
| UT-PAT-02 | Another patient tries to cancel | Refused; `access_denied` audited |
| UT-PAT-03 | Signed out | Refused |
| UT-PAT-04 | Less than 1 hour before | Refused with "less than an hour" |
| UT-PAT-05 | Completed consult | Can't be cancelled |
| UT-PAT-06 | Reschedule | New time held; old time freed; audited |
| UT-PAT-07 | Reschedule to a taken time | Refused; original time kept |
| UT-PAT-08 | Reschedule to another clinician's time | Refused |
| UT-PAT-09 | Reschedule to the same time | Refused politely; nothing changes |
| UT-PAT-10 | Turn AI off | Saved; upcoming consults switch off; past ones unchanged; audited |
| UT-PAT-11 | Turn GP sharing off | Upcoming consults switch off |
| UT-PAT-12 | Turn AI back on | Already-booked consults stay off |
| UT-PAT-13 | No patient record yet | Preferences can't be saved |
| UT-PAT-14 | Save with no change | No audit entry |

### Clinician — `tests/unit/clinician.test.ts` (11)

| ID | Checks | Expected |
| --- | --- | --- |
| UT-CLN-01 | Save notes | Saved; audited |
| UT-CLN-02 | Send with no summary | Refused |
| UT-CLN-03 | Send an unapproved draft | Refused; `send_blocked_unapproved` audited |
| UT-CLN-04 | Approve with "[Clinician: …]" placeholder | Refused |
| UT-CLN-05 | Approve very short text | Refused |
| UT-CLN-06 | Edit after approving | Approval cleared; send refused |
| UT-CLN-07 | Approve then send | Patient can read it; blank next-step lines dropped |
| UT-CLN-08 | Change, re-approve or re-send after sending | All refused |
| UT-CLN-09 | Another clinician's appointment | Refused; record hidden |
| UT-CLN-10 | Complete consult (twice) | Completed; one audit entry |
| UT-CLN-11 | Open a record | `intake.viewed` audited |

---

## End-to-end browser tests (Playwright) — 44 tests

These drive a real Chromium browser against a production build of the app.

### Search — `tests/e2e/01-search.spec.ts` (8)

| ID | Steps | Expected |
| --- | --- | --- |
| E2E-01 | Open home | Heading, demo banner, 111 and 1737 links, search form |
| E2E-02 | Type "otahuhu" in Suburb or city, press Search | `/doctors?place=otahuhu` with Dr Sione Taufa only |
| E2E-03 | Click "Paediatrics", then remove its filter chip | 1 result, then all 6 |
| E2E-04 | Type "Dr Ngata", then "Nobody Here", then "Show all" | 1 result, "No clinicians match", 6 results |
| E2E-05 | Sort by lowest price | Nurse practitioner at $45.00 first |
| E2E-06 | Open Dr Priya Raman's profile | Registration badge and number, $59.00, free times |
| E2E-07 | Open How it works → Prices | $59, $45, $99, $39 shown |
| E2E-08 | Open an unknown address | 404 page |

### Booking — `tests/e2e/02-booking.spec.ts` (9)

| ID | Steps | Expected |
| --- | --- | --- |
| E2E-10 | Type "I have crushing chest pain" | Stop screen, "Call 111", "We haven't booked anything" |
| E2E-11 | Type "it's hard to breathe" | Stop screen |
| E2E-12 | Tick "Thoughts of ending my life…" | Crisis screen with 1737; no Pay button |
| E2E-13 | Book for a child born 1 Sep 2026 | "Babies under 6 months…", Healthline number |
| E2E-14 | Pregnant: Yes, "heavy bleeding" | "Please get urgent care now" |
| E2E-15 | Press Continue without answers | Clear error messages on steps 1 and 2 |
| E2E-16 | Full booking as "Whetū Tāne-Smith" with Dr Priya Raman, then sign in with that email | $59.00 on profile and checkout; "You're booked" with UC- reference; booking and macron name in My account |
| E2E-17 | Book Tom Walker's first free time, reopen his profile | That time is gone |
| E2E-18 | Two browsers fill in the same time; both press Pay | First booked; second told "just booked" and sent back to choose a time |

### Account — `tests/e2e/03-account.spec.ts` (8)

| ID | Steps | Expected |
| --- | --- | --- |
| E2E-20 | Signed out, open My account | Sent to sign-in |
| E2E-21 | Sign in with the form as `whetu@example.test`, then Sign out | Account with history and child; sign out goes home |
| E2E-22 | Bad email and short password | Both errors shown |
| E2E-23 | Create an account | Empty account; preferences say "after your first booking" |
| E2E-24 | Book, reschedule to another time, then cancel | New time shown; "Cancelled"; no upcoming consults |
| E2E-25 | Another patient opens Whetū's summary | "We couldn't find that page" |
| E2E-26 | Whetū opens her summary | Text, e-prescription reference, "approved by Mei Chen" |
| E2E-27 | Whetū turns AI off; clinician opens the queue | Saved after reload; queue shows "No AI" |

### Clinician — `tests/e2e/04-clinician.spec.ts` (4)

| ID | Steps | Expected |
| --- | --- | --- |
| E2E-30 | Open the portal signed out; sign in; wrong code; right code | Sent to sign-in; code step; error for "12"; queue after "123456" |
| E2E-31 | Open the queue | Interpreter and "No AI" flags |
| E2E-32 | Open Rawiri Pōtae: save notes, reload; write summary; try Send; approve; edit; approve; send; complete; open audit log | Notes persist; Send disabled until approved and after edits; "Sent"; removed from queue; audit entries present; another patient can't open it |
| E2E-33 | Open the audit log | Entries listed |

### Accessibility, keyboard and speed — `tests/e2e/05-accessibility.spec.ts` (15)

| ID | Steps | Expected |
| --- | --- | --- |
| E2E-40 | Run axe-core (WCAG 2.1 A and AA plus best practice) on 8 public pages (`/`, `/doctors`, a profile, `/how-it-works`, `/ai-and-privacy`, `/book`, `/sign-in`, the waiting room), 2 patient pages and 3 clinician pages | No findings of any severity (13 tests) |
| E2E-41 | Open `/book` on emulated 3G | Usable within 5 seconds |
| E2E-42 | Keyboard only: Tab to "Skip to content" and press Enter; search with typing and Enter; choose "Me" with Space; Continue with Enter; choose a pill option with Space; Tab through 8 controls | Each step works; the next step's heading gets focus; every focused control shows a visible outline |

---

## Manual test cases

Things automation can't cover yet. Run these before a pilot and record results here.

| ID | Test | Steps | Expected | Status |
| --- | --- | --- | --- | --- |
| MAN-01 (DC-19) | Screen-reader booking | Book a consult using only NVDA (Windows) or VoiceOver (Mac/iPhone) | Every field announced with its label; errors read out; booking completes | Not run |
| MAN-02 | Keyboard only | Search, book and sign in with Tab/Enter/Space only | Visible focus at every step; nothing unreachable | Partly automated (E2E-42); full manual run not done |
| MAN-03 (DC-20) | Real slow phone | Use the site on a low-end Android over a poor mobile connection | Pages usable; booking completes | Not run |
| MAN-04 | Mobile layout | Check every page at 375 px wide | No sideways scrolling; buttons easy to tap | Spot-checked during development |
| MAN-05 | Red-flag wording review | Medical director reviews every rule and message in `src/lib/triage.ts` | Signed-off list replaces the placeholder | Not done |
| MAN-06 | Te reo Māori review | Māori reviewer checks greetings, labels and place names | Approved or corrected | Not done |
| MAN-07 | Usability with patients | 6 patients (older person, newcomer with English as a second language, screen-reader user) and 2 clinicians try the flows | Findings list ranked by severity | Not done |
| MAN-08 (DC-10) | Clinician no-show | — | — | Blocked (no video yet) |
| MAN-09 (DC-11) | Video drops | — | — | Blocked (no video yet) |
| MAN-10 (DC-12) | E-prescription | — | — | Blocked (no NZePS partner yet) |

---

## Known gaps

- **Load.** UT-BKG-21 proves simultaneous bookings are safe; how the app performs under a
  clinic-day load is still untested (k6 in the plan).
- **Sign-in is a mock.** Tests confirm the app's own checks (ownership, roles in the UI) but
  not real authentication. When a real identity provider is added, add tests that every
  server action rejects unauthenticated and wrong-role requests.
- **The clinician is fixed** (Dr Aroha Ngata) — there are no multi-clinician permission
  tests beyond "can't touch another clinician's appointment".
- **No AI, payments, video, email/SMS, e-prescribing or GP messaging yet**, so DC-10 – DC-15
  are blocked or not run. Each needs its own tests when built (the plan suggests promptfoo
  for AI safety tests and Stripe test cards for payments).
- **CI has not run on GitHub yet.** The workflow was written and the same commands pass
  locally on Windows; check the first run after pushing.

## Adding a test

1. Pick the next free ID in the right group (e.g. `UT-BKG-21`, `E2E-19`) and put it at the
   start of the test name.
2. Unit tests: use `bookingInput()`, `freeSlot()` and `signInAs()` from
   `tests/unit/support/helpers.ts`. The database is reset before every test.
3. Browser tests: use `loginAs()` and `book()` from `tests/e2e/helpers.ts`. Use a new
   `@example.test` email and a clinician/time not used by other tests, because browser
   tests share one database within a run.
4. Break the feature on purpose and check the new test fails, then restore it.
5. Add a row to this document.
