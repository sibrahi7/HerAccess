# HerAccess: dispenser stock reporting

A browser website for EMU Changing the Cycle. Students anonymously report a dispenser or basket; approved WRC staff review saved reports and confirm restocks or repairs.

- `/`: public student reporting, location QR selection, database statuses and available alternatives.
- `/staff`: approved email plus six-digit sign-in code; saved station directory, history and staff/admin controls.
- React + Vite + strict TypeScript; Supabase PostgreSQL, PostGIS and Auth.
- Both routes require the configured database. Missing settings show an error; no sample dashboard or unsent preview is served.
- The weekly-summary email job is implemented separately from sign-in emails;
  configure and verify it using [the weekly email setup guide](docs/weekly-email-setup.md).
  Backup/export jobs and the production handoff remain separate work.

## Run

Create `.env.local` from `.env.example` if it does not exist. Keep it out of Git. Use only the supplied public project URL and publishable key. If an older local configuration selects demo mode, update it to database mode using the installer.

```bash
npm ci
npm test
npm run check:connection
npm run dev
```

Use the Local address Vite prints. Add `/staff` for sign-in. The configured project is `heraccess-dev`; reports and staff actions are persisted there. Publishing and the WRC production handoff require their separate verification.

## Install the connected update on an existing Mac checkout

Download and extract the connected update. Its installer verifies the destination, backs up existing source and `.env.local` outside the Git project, creates a feature branch, copies the update, and configures the public connection. Other private environment settings are preserved. It runs dependency installation, tests, type checking, a production build and read-only database checks. It sends no emails, applies no database migration and performs no Git push.

Run the extracted package's `install.mjs` with the existing project folder as its argument. Follow `START-HERE.md` in that package for the exact command.

## Verification

```bash
npm run typecheck
npm run lint
npm run format:check
npm test
npm run test:installer
npm run build
npm run check:connection
```

The read-only connection check loads the actual station directory and verifies that anonymous requests cannot read the staff overview. It does not create reports or request sign-in emails.

See [WRC access and acceptance checks](docs/wrc-admin-setup.md) and [the decisions log](docs/decisions.md). SQL tests are in `supabase/tests/foundation.sql`. Database statuses and staff permissions are enforced in database functions, with raw tables denied to browsers.

Current verification and handoff: [access checks](docs/access-verification.md),
[weekly summaries](docs/weekly-email-setup.md), and [next-session work](docs/next-session.md).
