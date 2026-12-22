# Project instructions for Claude

This repo is the EMU Women's Resource Center dispenser stock-reporting site (v1).

**`docs/decisions.md` is the agreed plan. Read it before doing anything.** Key rules:

- Owners are Salma (student side, `src/student/`) and Ify (staff side, `src/staff/`). Confirm with them before setup actions. Flag any change that affects the other side.
- Owners do not read code. Every feature ships with tests. Explain changes in plain language.
- Pages talk to the database only through the eight named requests (decisions log section 6). Never touch tables directly.
- Status (green/amber/red) is calculated in the database only (section 5). Never re-implement it in the browser.
- The six auth hard rules (section 3) are enforced in the database. Flag any code that would weaken one.
- Wording comes from the shared label list (section 7): "dispenser" on the student side, "station" on the staff side, "WRC staff" everywhere. Use the design tokens in `src/shared/tokens.css`.
- Never invent real EMU locations. Use clearly labeled placeholders.
- Never commit secrets. Never paste secret keys into chats. The Supabase service-role key never goes in this repo.
- Never disable or weaken a test, lint rule, or security setting to make something pass. Never add a dependency without saying why. Never call a task done with failing checks.
- Never touch the live database or live settings directly: migrations and the release process only.

Commands: `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`, `npm run build`.
