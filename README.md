# HerAccess: dispenser stock reporting

EMU Women's Resource Center (WRC) v1: students anonymously report dispenser stock, WRC staff see reports and log restocks, and a weekly summary email goes to WRC.

- `/` is the student report page. `/staff` is the staff dashboard (invite-only sign-in).
- Stack: React + Vite + TypeScript, Supabase (Postgres, PostGIS, Auth), hosted on Cloudflare.
- The plan lives in [`docs/decisions.md`](docs/decisions.md).

## Run it

```bash
npm install
npm run dev
```

Open the address it prints. `/` is the student page, `/staff` the staff page.

## Checks (also run automatically on every push)

```bash
npm run typecheck
npm run lint
npm run format:check
npm test
npm run build
```

## Layout

| Folder         | Owner         | What                                                         |
| -------------- | ------------- | ------------------------------------------------------------ |
| `src/student/` | Salma         | Student page                                                 |
| `src/staff/`   | Ify           | Staff dashboard                                              |
| `src/shared/`  | Jointly owned | Labels, design tokens, time helper, generated database types |
| `supabase/`    | Jointly owned | Tables, security rules, the eight requests                   |
| `export/`      | Salma         | Daily Google Sheets export script                            |
| `docs/`        | Everyone      | Decisions log, runbook                                       |

## Status

Phase 2 (repo skeleton) is in place. Next: Phase 3 database foundation (Ify) and Phase 4a look and wording (Salma). See section 12 of the decisions log.
