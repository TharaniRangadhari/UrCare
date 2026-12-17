# UrCare — online doctor consultations for New Zealand

UrCare (working name; "DoctorLink NZ" in the project plan) is a web app for booking video or
phone consults with NZ-registered GPs and nurse practitioners. It is built around three ideas
from the plan's gap analysis:

- **Price first** — the all-in, GST-inclusive NZD price is shown before you book.
- **Your language** — clinicians who speak your language, or a free interpreter.
- **Back to your GP** — with consent, a summary goes to your own GP after the consult.

> **Status: prototype.** Every clinician, patient, review and registration number is
> fictional. There is no real payment, video, sign-in, e-prescribing or GP messaging yet.
> Do not use it with real patients or real health information.

---

## Contents

1. [Quick start](#quick-start)
2. [Try the demo](#try-the-demo)
3. [What works today](#what-works-today)
4. [Tech stack](#tech-stack)
5. [Project structure](#project-structure)
6. [Database](#database)
7. [How the code fits together](#how-the-code-fits-together)
8. [Safety and privacy rules in the code](#safety-and-privacy-rules-in-the-code)
9. [Testing](#testing)
10. [Placeholders and known limits](#placeholders-and-known-limits)
11. [Roadmap](#roadmap)
12. [Before real patients](#before-real-patients)
13. [Troubleshooting](#troubleshooting)
14. [Working on the code](#working-on-the-code)

---

## Quick start

**You need:** Node.js 20 or newer (developed on Node 24) and npm. Works on Windows, macOS and
Linux.

```bash
cd web
npm install
npm run dev
```

Open <http://localhost:3000>.

`npm run dev` first creates the local database (`web/data/urcare.db`) and fills it with fake
data if it is empty, then starts the site. Nothing else to install — the database is a single
SQLite file.

| Command (run in `web/`) | What it does |
| --- | --- |
| `npm run dev` | Set up the database if needed, then start the dev server |
| `npm run build` | Set up the database if needed, then make a production build (also type-checks) |
| `npm start` | Run the production build |
| `npm run lint` | Lint the code |
| `npm run db:setup` | Create/update tables; load fake data only if the database is empty |
| `npm run db:reset` | Clear all data (including your test bookings) and reload the fake data |
| `npm run db:generate` | After changing `src/db/schema.ts`, create a new migration |
| `npm run db:studio` | Browse the database in Drizzle Studio |
| `npm run typecheck` | Type-check the whole project |
| `npm test` | Unit and integration tests (Vitest) |
| `npm run test:e2e` | Browser tests (Playwright; builds the app and runs it on port 3100) |
| `npm run test:all` | Lint + type check + unit + browser tests — what CI runs |
| `npm run test:report` | Run everything and write a PDF report to `TEST_REPORT.pdf` |
| `npm run demo:video` | Record a captioned 2½-minute demo walkthrough to `demo/urcare-demo.webm` (uses its own demo database) |

---

## Try the demo

The app pretends today is **Thursday 3 December 2026, 8:00 am NZ time** so the fake
appointments and free times always look current (see `src/lib/demo-clock.ts`).

### Sign in

Sign-in is a mock: **any email and any password of 8+ characters work**. Don't use a real
password.

| Who | How to sign in | What you'll see |
| --- | --- | --- |
| Demo patient with history | Patient tab, `whetu@example.test` | An upcoming consult, two past consults with summaries, a child on the account |
| New patient | Patient tab, any email | An empty account; bookings made with that email appear here |
| Clinician | Clinician tab, any email, then any 6-digit code | The portal for Dr Aroha Ngata (the portal always shows her for now) |

### Things to try

1. **Search** on the home page (specialty, doctor's name, suburb or city — macrons optional,
   so "otahuhu" finds Ōtāhuhu). It opens the **Find a clinician** page with filters and sort.
2. **Book a consult.** Try typing "crushing chest pain", ticking a warning sign, or booking for
   a baby under 6 months — the booking stops and shows who to call.
3. **Book for real** (saved to the database) and see it in **My account**. Then
   **Reschedule** or **Cancel** it.
4. In **My account**, turn **AI-drafted notes** off — the clinician queue then shows "No AI"
   for your upcoming consult.
5. As the clinician, open a patient from the **Queue**: save notes, write the patient
   summary, **approve**, then **send**. Try sending before approving — it's blocked.
6. Click **Complete consult**, then sign in as the patient and open the summary.
7. Open **Audit log** in the clinician portal to see every view and change recorded.

To start again from clean data: `npm run db:reset`, then restart `npm run dev`.

---

## What works today

### Patient site

| Page | Route | Status |
| --- | --- | --- |
| Home with clinician search | `/` | Working |
| Find a clinician (filters, sort, next free times) | `/doctors` | Working, from the database |
| Clinician profile | `/doctors/[id]` | Working |
| How it works, prices, refunds, FAQ | `/how-it-works` | Content page |
| AI use, privacy, Code of Rights | `/ai-and-privacy` | Draft wording |
| Booking (5 steps) | `/book` | **Saves to the database**; payment is a placeholder |
| Sign in / create account | `/sign-in` | Mock sign-in |
| My account | `/account` | Real appointments, saved consents, cancel |
| Reschedule | `/account/appointments/[id]/reschedule` | Working |
| Visit summary | `/account/visits/[id]` | Working; only once sent, only to its owner |
| Waiting room / consult room | `/consult/[id]` | Screens only, no real video |

### Clinician portal

| Page | Route | Status |
| --- | --- | --- |
| Today's queue | `/clinician` | Working, from the database |
| Consult workspace | `/clinician/consults/[id]` | Notes, summary draft → approve → send, complete: working. E-prescribe, GP letter, certificate, referral: screens only |
| Audit log | `/clinician/audit` | Working |

---

## Tech stack

| Part | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, Cache Components, Server Actions), React 19 |
| Language | TypeScript |
| Styling | Tailwind CSS v4, Figtree font |
| Database | SQLite (one file) via `better-sqlite3` |
| Database toolkit | Drizzle ORM + Drizzle Kit (schema, migrations, studio) |
| Scripts | `tsx` (runs the database setup script) |

The plan's production choice is **hosted Postgres in an NZ/AU region** (Supabase or Neon).
Drizzle keeps that move small — see [Database](#database).

---

## Project structure

```
UrCare/
├── README.md                 ← this file
├── TEST_CASES.md             ← every test case and how to run them
├── TEST_REPORT.md            ← results of the latest full test run
├── TEST_REPORT.pdf           ← the same as a PDF (npm run test:report)
├── .github/workflows/ci.yml  ← runs lint, type check and all tests on every push
└── web/                      ← the Next.js app (run all commands here)
    ├── drizzle/              ← SQL migrations (commit these)
    ├── data/                 ← the SQLite database files (git-ignored, never commit)
    ├── tests/
    │   ├── unit/             ← Vitest unit + integration tests (temporary database per file)
    │   └── e2e/              ← Playwright browser tests
    ├── vitest.config.mts
    ├── playwright.config.ts
    └── src/
        ├── app/
        │   ├── (site)/       ← patient-facing pages (shared header/footer)
        │   │   ├── page.tsx          home + search
        │   │   ├── doctors/          clinician search and profiles
        │   │   ├── book/             booking wizard + server action
        │   │   ├── account/          my account, cancel, reschedule, consents, summaries
        │   │   ├── consult/          waiting room / consult room
        │   │   ├── sign-in/          mock sign-in
        │   │   ├── how-it-works/
        │   │   └── ai-and-privacy/
        │   ├── clinician/    ← clinician portal (queue, workspace, audit log) + actions
        │   ├── layout.tsx    ← root layout
        │   └── globals.css   ← design tokens and shared classes
        ├── components/       ← shared UI (header, footer, cards, search form, stop screen…)
        ├── db/
        │   ├── schema.ts     ← all tables
        │   ├── open.ts       ← opens the SQLite file
        │   ├── index.ts      ← the `db` used by the app (server only)
        │   ├── seed-data.ts  ← fake clinicians, patients, appointments
        │   └── setup.ts      ← migrate + seed / reset script
        └── lib/
            ├── api.ts        ← all reads the pages use
            ├── booking.ts    ← create a booking (server-side checks)
            ├── patient.ts    ← cancel, reschedule, consents
            ├── clinician.ts  ← notes, summaries, complete consult
            ├── audit.ts      ← audit log writer
            ├── triage.ts     ← red-flag rules (placeholder list)
            ├── clinician-search.ts  ← search/filter/sort logic
            ├── mock-session.ts      ← mock sign-in (browser)
            ├── session-cookie.ts    ← demo cookie name
            ├── demo-clock.ts        ← fixed "today" for the demo
            ├── types.ts, format.ts, languages.ts
```

---

## Database

### Where it lives

A single SQLite file at `web/data/urcare.db`. It is **git-ignored and must never be
committed** — once real, it would hold health information. Everyone recreates it locally from
the committed schema, migrations and fake data (`npm run db:setup`, which also runs
automatically before `dev` and `build`).

Set `DATABASE_FILE=/path/to/file.db` to use a different file.

### Tables

| Table | Holds |
| --- | --- |
| `clinicians` | Name, role, council and registration number, languages, specialties, location, bio, rating |
| `price_options` | Consult types and prices (stored in **cents**, GST inclusive) |
| `slots` | Free and booked times. `appointment_id` is unique, so a slot can hold only one booking |
| `patients` | Adults and children (a child has `guardian_id`), contact details, usual GP, consent preferences |
| `appointments` | Who, with whom, when, status, consents, price paid, who booked, clinician's private notes |
| `intakes` | The patient's answers: symptoms, duration, medicines, allergies, pregnancy |
| `visit_summaries` | Plain-English summary and next steps; approved and sent times |
| `audit_log` | Append-only record of who viewed or changed what, and when |

### Changing the schema

1. Edit `web/src/db/schema.ts`.
2. Run `npm run db:generate` — this writes a new file in `web/drizzle/`.
3. Run `npm run db:setup` (or just `npm run dev`) to apply it.
4. **Commit the new migration file** together with the schema change.

Migrations so far: `0000_init`, `0001_booking`, `0002_clinical`.

### Moving to Postgres later

Change the dialect in `drizzle.config.ts` and the column helpers in `schema.ts`
(`sqliteTable` → `pgTable`), swap `src/db/open.ts` for a Postgres connection, and generate
a fresh migration. Pages and `src/lib/*` mostly stay the same. Note that `better-sqlite3`
queries are synchronous; a Postgres driver is async, so `db.transaction` blocks in
`booking.ts`, `patient.ts` and `clinician.ts` will need `await`.

---

## How the code fits together

- **Reads:** pages only call functions in `src/lib/api.ts`.
  - Shared lists (clinicians, slots, prices, clinician queue) use Next's `"use cache"` with
    tags `slots`, `prices` and `queue`.
  - Per-patient data (account, summaries) is read per request using the demo cookie.
  - The audit log page and clinician workspace always render per request.
- **Writes:** forms call **Server Actions** (`app/(site)/book/actions.ts`,
  `app/(site)/account/actions.ts`, `app/clinician/actions.ts`). These call the logic in
  `src/lib/booking.ts`, `patient.ts` and `clinician.ts`, which re-check everything on the
  server, write inside a transaction, add an audit entry, and then refresh the cached lists
  with `updateTag`.
- **Who is signed in (demo):** `src/lib/mock-session.ts` stores a fake session in the
  browser and mirrors the email into the `urcare_demo_email` cookie so the server can load
  that patient's records. Account and clinician pages wait for this in the browser.

---

## Safety and privacy rules in the code

| Rule (from the plan) | Where |
| --- | --- |
| Red flags stop the booking and show 111 / 1737 / Healthline | `src/lib/triage.ts`, checked in the browser **and** again on the server in `src/lib/booking.ts` |
| Babies under 6 months can't be booked online | `triage.ts` |
| Price shown before booking matches checkout; price paid is stored | `booking.ts` (`price_cents`) |
| A time can never be double-booked | unique `slots.appointment_id` + claim inside a transaction |
| AI is off unless the patient says yes; turning it off applies to upcoming consults | booking form, `patient.ts` `updateConsents` |
| A summary can't reach the patient until the clinician approves it; edits un-approve it | `clinician.ts` |
| Patients see only their own (or their child's) records | `canViewAppointment` in `api.ts`; blocked attempts are audited |
| Every view and change is logged, without clinical detail | `src/lib/audit.ts`, `/clinician/audit` |
| Reminders never contain health details | wording only so far (reminders not built) |
| No real patient data anywhere | all seed data is fictional; the `.db` file is git-ignored |

> The red-flag list in `triage.ts` is a **placeholder**. The medical director must write and
> sign off the real list, and every rule needs a unit test.

---

## Testing

There are **115 unit/integration tests** (Vitest) and **44 browser tests** (Playwright), and
all pass. They cover every plan test case that can be tested today: the red-flag stops
(DC-01 – DC-05), booking and double booking (DC-06 – DC-09), approve-before-send (DC-16),
privacy between patients (DC-17), AI opt-out (DC-18), and automated accessibility and
slow-connection checks (part of DC-19 and DC-20).

```bash
cd web
npx playwright install chromium   # once
npm run test:all                  # lint + type check + unit + browser tests
```

**[TEST_CASES.md](TEST_CASES.md)** lists every test case with its steps, expected result and
latest result, maps them to the plan's DC-01 – DC-20, and lists the manual tests still to do.
GitHub Actions (`.github/workflows/ci.yml`) runs the same checks on every push and uploads
the Playwright report.

---

## Placeholders and known limits

- **Sign-in is fake.** Any email/password works and identity is not checked on the server.
  The clinician portal always acts as Dr Aroha Ngata.
- **No payment.** The checkout shows a placeholder; nothing is charged.
- **No emails or texts** (confirmations, reminders, summaries to GPs).
- **No video or phone calls.** The consult room is a set of screens.
- **No AI.** "AI draft" text is seeded sample text.
- **E-prescribing, GP letter, medical certificate, referral** are screens only.
- **Fixed date** (`DEMO_NOW` = 3 Dec 2026) — remove once real bookings start.
- **Medicines and allergies** for older seeded bookings may read "None given".
- After `npm run db:reset`, restart the dev server so cached lists refresh.

---

## Roadmap

1. **Booking** — ✅ slots, ✅ server red-flag checks, ✅ saves, ✅ cancel/reschedule ·
   ⏳ Stripe test-mode payment (needs Stripe test keys) · ⏳ confirmation email (needs an email
   service, or a dev "outbox" first)
2. **Patient account** — ✅ appointments, ✅ saved consents, ✅ visit summaries ·
   ⏳ add a child, request records/correction
3. **Clinician portal** — ✅ queue, ✅ notes, ✅ approve-and-send summaries, ✅ audit log ·
   ⏳ GP letter sending, certificates, referrals
4. **Real sign-in** — managed identity provider (e.g. Auth0 or Clerk), MFA for clinicians,
   server-side checks on every action
5. **Video consults and reminders** — healthcare-grade video (e.g. Daily or Twilio), NZ/AU
   hosting, no recording by default; SMS/email reminders
6. **AI drafting** behind an on/off switch, then **e-prescribing** (NZePS-certified system) and
   **GP messaging** — depend on vendor access
7. **Automated tests** — ✅ unit tests, ✅ browser tests, ✅ CI workflow · ⏳ load test for
   simultaneous bookings, AI safety tests (promptfoo) once AI exists

---

## Before real patients

From the plan — none of this is done, and the app must not see real health information until
it is:

- Licensed clinical partner and a **medical director** who signs off the red-flag list, AI
  rules and clinical policies.
- **Lawyer and privacy officer** review of terms, privacy statement and consent wording
  (Health Information Privacy Code 2020, Privacy Act 2020, Code of Rights).
- **Te reo Māori and tikanga** reviewed by a Māori reviewer.
- Real sign-in with MFA, **hosted Postgres in an NZ/AU region** with encryption at rest,
  backups and row-level security.
- Clinician registrations checked against the Medical Council / Nursing Council registers.
- Security review and penetration test; accessibility testing (WCAG 2.1 AA) with real users.
- Remove the demo banner, demo clock, mock sign-in and seed data.

---

## Troubleshooting

| Problem | Fix |
| --- | --- |
| `npm install` warns that install scripts were blocked (esbuild) | Usually harmless here. If `npm run db:setup` fails, run `npm install-scripts approve esbuild` and reinstall |
| `better-sqlite3` fails to install | Use a current Node LTS (20+); prebuilt binaries cover Windows, macOS and Linux |
| Pages show old slots or clinicians after `db:reset` | Restart `npm run dev` (the running server caches lists) |
| "Database already has data — skipping seed" | Expected. Use `npm run db:reset` to start over |
| My account is empty | Sign in with the same email you booked with, or `whetu@example.test` |
| Port 3000 is busy | `npm run dev -- -p 3001` |

---

## Working on the code

- **Never commit** `web/data/` or any `.db` file, `.env` files, or real patient data.
- **Do commit** schema changes together with their migration in `web/drizzle/`.
- Pages read through `src/lib/api.ts`; writes go through a Server Action → `src/lib/*.ts`.
  Keep checks on the server, not only in the browser.
- Add an `audit(...)` entry for anything that views or changes health information. Keep the
  `detail` free of symptoms, notes and doses.
- Money is stored in cents. Times are stored as ISO strings in UTC and shown in
  `Pacific/Auckland`.
- This project uses **Next.js 16**, which differs from older versions (async `params`,
  Cache Components, `updateTag`). Check `web/node_modules/next/dist/docs/` before relying on
  older patterns.
