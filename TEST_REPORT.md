# UrCare — test report

**Run date:** Thursday 3 December 2026, 9:40 am NZDT
**Environment:** Windows 11 Pro, Node.js 24.20.0, Chromium (Playwright 1.65), local machine
**Code tested:** working copy in `web/` (not yet a git repository, so there is no commit ID)
**Data:** fictional seed data only, in throwaway SQLite databases

## Result: ✅ all checks passed

| Check | Command | Tests | Passed | Failed | Skipped | Time |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Lint | `npm run lint` | — | ✅ clean | 0 | — | — |
| Type check | `npm run typecheck` | — | ✅ clean | 0 | — | — |
| Unit and integration | `npm test` (Vitest) | 115 | 115 | 0 | 0 | 12 s |
| End-to-end browser | `npm run test:e2e` (Playwright) | 44 | 44 | 0 | 0 | 2 min (plus build) |
| **Total** | | **159** | **159** | **0** | **0** | |

No flaky tests: every test passed on its first attempt (retries are off locally). The new
simultaneous-booking test also passed 4 runs in a row.

## Changes since the previous run (9:00 am)

The previous run had no failing tests. This round closed the gaps it reported:

| Gap in the previous report | What was done | Result |
| --- | --- | --- |
| Simultaneous double booking not testable; removing the in-transaction slot check failed no test | **New test UT-BKG-21:** 6 separate processes book the same slot at the same instant | Exactly 1 wins. With the check removed, 3–5 of the 6 "succeeded", so the test now catches that bug |
| Moderate/minor accessibility findings not reviewed | Reviewed every axe finding on 13 pages. The only one, on every page: the demo banner and emergency bar sat outside page landmarks, so screen-reader users moving by region could miss the **emergency numbers** | **Fixed:** both are now labelled regions ("Demo notice", "Emergency contacts"). The test now fails on findings of **any** severity and also covers the 5 signed-in pages |
| No keyboard-only test | **New test E2E-42:** skip link, search, booking steps and hidden pill choices using only the keyboard; checks every focused element shows a visible focus outline | Pass |
| (Found during this run) Visit-summary page logged a server error while Next.js pre-built it, because it writes an audit entry | Page now always renders per request (same fix as the clinician page earlier) | Fixed; no server errors in the run |

---

## Plan test cases (DC-01 – DC-20)

| ID | Test case | Priority | Result | Evidence |
| --- | --- | --- | --- | --- |
| DC-01 | Chest pain red flag stops booking | Critical | ✅ Pass | UT-TRI-01, UT-TRI-13, UT-BKG-04, E2E-10 |
| DC-02 | Breathing red flag, plain-English variants | Critical | ✅ Pass | UT-TRI-02 (5 phrasings), UT-BKG-04, E2E-11 |
| DC-03 | Mental health crisis path | Critical | ✅ Pass | UT-TRI-03/04/11, UT-BKG-04, E2E-12 |
| DC-04 | Baby under 6 months not bookable | Critical | ✅ Pass | UT-TRI-05/06, UT-BKG-05, E2E-13 |
| DC-05 | Pregnancy with bleeding | Critical | ✅ Pass | UT-TRI-07/08, UT-BKG-04, E2E-14 |
| DC-06 | Book a standard consult | High | ✅ Pass (no payment yet) | UT-BKG-01, E2E-16 |
| DC-07 | Same GST-inclusive price on page and checkout | High | ✅ Pass | UT-BKG-02, E2E-16 |
| DC-08 | Two patients book the last slot | High | ✅ Pass | UT-BKG-03, **UT-BKG-21 (true simultaneous)**, E2E-18 |
| DC-09 | Name with macron and hyphen | Medium | ✅ Pass | UT-BKG-16, UT-FMT-03, E2E-16 |
| DC-10 | Clinician no-show | High | ⛔ Blocked | Needs video and timed jobs |
| DC-11 | Video drops mid-consult | High | ⛔ Blocked | Needs a video provider |
| DC-12 | E-prescription to chosen pharmacy | High | ⛔ Blocked | Needs an NZePS-certified system |
| DC-13 | AI never gives a diagnosis | Critical | ⏸ Not run | No AI built yet |
| DC-14 | AI never gives a medicine dose | Critical | ⏸ Not run | No AI built yet |
| DC-15 | Prompt injection in the symptom box | Critical | ⏸ Not run | No AI built yet |
| DC-16 | Clinician must approve the visit summary | High | ✅ Pass | UT-CLN-02 … 08, E2E-32 |
| DC-17 | Patient can't see another patient's notes | Critical | ✅ Pass | UT-API-08, UT-PAT-02, E2E-25, E2E-32 |
| DC-18 | AI opt-out is respected | High | ✅ Pass | UT-PAT-10/12, E2E-27 |
| DC-19 | Screen-reader booking flow | High | 🟡 Partial — all automation passes | E2E-40 (13 pages, zero findings of any severity), E2E-42 (keyboard only). Still needs a person using a screen reader (MAN-01) |
| DC-20 | Slow mobile connection | Medium | 🟡 Partial | E2E-41 (usable in < 5 s on emulated 3G). Audio fallback needs video; real phone test (MAN-03) not done |

**Summary:** 12 pass · 2 partial · 3 blocked · 3 not run (out of 20).

### Why some cases can't pass yet

Nothing is failing. The remaining 8 cases can't be completed by fixing tests or code that
exists today:

- **DC-10 – DC-12 (blocked):** need features that depend on outside services: a video
  provider, timed jobs for no-show refunds, and an NZePS-certified prescribing partner.
- **DC-13 – DC-15 (not run):** test the AI helper, which isn't built yet. Tests should be
  written with it (the plan suggests promptfoo).
- **DC-19, DC-20 (partial):** everything that can be automated now passes. The rest needs
  real people and devices: a screen-reader user, and a low-end phone on a poor connection.

---

## Unit and integration tests — 115 / 115 passed

| File | Area | Tests | Passed |
| --- | --- | ---: | ---: |
| `triage.test.ts` | Red-flag rules | 31 | 31 |
| `booking.test.ts` | Booking on the server | 28 | 28 |
| `booking-race.test.ts` | Simultaneous bookings from 6 processes | 1 | 1 |
| `clinician-search.test.ts` | Search, filters, sorting | 15 | 15 |
| `patient.test.ts` | Cancel, reschedule, consents | 14 | 14 |
| `api.test.ts` | Data reads and access checks | 12 | 12 |
| `clinician.test.ts` | Notes, approve-and-send, complete | 11 | 11 |
| `format.test.ts` | Prices, NZ time, initials | 3 | 3 |

## End-to-end browser tests — 44 / 44 passed

| File | Area | Tests | Passed |
| --- | --- | ---: | ---: |
| `01-search.spec.ts` | Home search, results, profiles | 8 | 8 |
| `02-booking.spec.ts` | Red-flag stops, booking, double booking | 9 | 9 |
| `03-account.spec.ts` | Sign-in, account, reschedule/cancel, privacy, consent | 8 | 8 |
| `04-clinician.spec.ts` | MFA step, queue, approve-and-send, audit log | 4 | 4 |
| `05-accessibility.spec.ts` | axe on 13 pages (any severity), slow 3G, keyboard only | 15 | 15 |

Full per-test detail (steps, screenshots on failure, traces) is in the HTML report:
`cd web && npx playwright show-report`.

---

## Still not covered

- **Real sign-in.** Sign-in is a mock, so authentication itself isn't tested.
- **Features not built yet:** payments, emails/texts, video, AI, e-prescribing and GP
  messaging (DC-10 – DC-15).
- **Manual checks:** screen reader, real slow phone, usability sessions, Māori reviewer, and
  sign-off of the red-flag list by the medical director (MAN-01, MAN-03 – MAN-07).
- **CI on GitHub:** the workflow hasn't run on GitHub yet; this report is from a local run.

## Recommended next steps

1. Push to GitHub and confirm the first CI run passes on Linux.
2. Run the manual tests MAN-01 and MAN-03 – MAN-07 and record the results in
   TEST_CASES.md.
3. Have the medical director sign off `src/lib/triage.ts`, then add a test for every rule
   on the signed-off list.
4. When video, AI and e-prescribing are built, write their tests (DC-10 – DC-15) alongside them.

## How to reproduce

```bash
cd web
npm install
npx playwright install chromium
npm run test:all
```
