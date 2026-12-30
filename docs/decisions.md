# CTC Stock Reporting — Decisions Log (Project copy)

## WRC staff access and development database — December 24, 2026

Salma approved creating `heraccess-dev` in the existing WRC Supabase organization, and requested protected access for Kimberly and approved WRC staff. The development project now exists. WRC report notifications, invitations, weekly mail, backups and live deployment are not enabled by this step.

- In database mode, `/staff` uses Supabase email-code sign-in. Sessions persist until sign-out, and sign-out remains visible while accessing staff data. Database requests check the current approved account on every call. The app does not authorize anyone from editable user metadata or merely from an `@emich.edu` domain.
- The two administrator addresses were approved in the development database, not embedded in public source, migration files or client environment variables. Admins can list, approve, remove and change roles of other staff. Adding an approved address sends no invitation.
- Auth account creation and authentication-token changes are checked against the approved list by a database trigger. Every staff request additionally checks an existing confirmed Auth user and the current active approved row. Removing access therefore denies subsequent database requests even if a client still holds an old access token.
- The permanent-admin and last-active-admin protections are enforced in the database, and staff-list changes are audited. The official permanent WRC inbox still needs to be designated before a live launch; personal admin access is not a substitute for that organizational account.
- The separate repair workflow adds `staff_issue_resolutions` to the original six tables. A repair confirmation is append-only and never clears stock warnings; restocks never close technical issues. Browser pages call six RPCs implemented for this stage: `get_location_statuses`, `submit_report`, `get_staff_overview`, `get_recent_activity`, `log_station_action` (restock or repair), and `manage_staff`. The two job-only requests remain deferred with their jobs.
- All raw tables have RLS and no client table privileges. Exposed RPC facades are SECURITY INVOKER; narrowly granted private implementations validate inputs and staff access. Status, report counts, nearest available alternatives and live dashboard summaries are calculated in PostgreSQL. An unreported station without a staff restock shows **No report data**, matching the reviewed demo. An initial confirmed restock is required to claim products are available.
- The source directory seeds 39 building groups and 59 individually described points. It does not invent initial stock or coordinates. Fourteen ambiguous groups remain pending. PostGIS is installed; cross-building nearest results require confirmed coordinates. Same-building alternatives can work without them, and stations with open technical issues are excluded.
- The database strictly enforces 30 reports per location per rolling hour using a station row lock. The ten-minute cooldown is a best-effort browser timestamp per station, with no device identifier or fingerprint sent or stored. A strict cross-browser physical-device limit would require a separate privacy decision. Honeypot submissions are silently dropped.
- Database mode requires explicit client-safe configuration. `.env.example` contains only the development URL and publishable key. Secret/service-role keys are rejected by configuration validation. The official Supabase JavaScript client is pinned for staff Auth and RPCs; public reporting uses only anonymous RPC requests, and staff code remains lazy-loaded.
- Email delivery and templates must be configured before testing staff sign-in. Both Confirm signup and Magic link templates must contain the six-digit token, and email confirmation must remain enabled. Supabase's built-in email sender is restricted to organization-team addresses; WRC app users do not need Supabase infrastructure access. Configure a proper SMTP sender for other staff before sharing access. Sign-in codes and report-summary notifications are separate features.
- The development schema passed 29 functional checks with all temporary accounts and reports rolled back. App tests cover configuration, validated responses, sign-in, admin controls and connected reporting. The jsdom test dependency was upgraded to remove the parse5 advisory found during dependency review. Deployment and actual email-code delivery are separate checks and have not been represented as completed.

## Staff dashboard demo — December 23, 2026

Salma's current instruction is to build the WRC-side directory first, connect the database later, and set up access and notifications after showing it to WRC. This supersedes any earlier sequencing that required live setup before reviewing the screens.

- Step 3 replaces the `/staff` shell with a clearly labelled interactive demo. It uses the same 59 individually described supply points as the student directory, including baskets. Eight stations have fictional sample activity; the other 51 show **No report data**, not a claim that products are available.
- Include building and status filters, summary counts, exact Detroit timestamps, station history, and a recent activity feed labelled **Student report** or **Staff confirmed**. Pending room descriptions remain visible for clarification and are not converted into invented stations.
- Keep **Mark restocked** and **Mark issue resolved** as separate actions. Both require a confirmation naming the location and accept an optional staff note of up to 500 characters. Restocking resets the sample stock warning and report count without clearing an issue; issue resolution leaves stock and the last restock intact. Both append a demo actor and current timestamp to history; no backdating.
- All demo changes stay in React memory and reset on refresh. Student report previews are not connected to the staff sample activity. No database, authentication, email, scheduled jobs, persistent browser storage, or WRC messages are configured in this step. Demo access is not a secure staff sign-in.
- `src/staff/demoDashboard.ts` is a demonstration adapter with precomputed sample snapshots. It is not the production stock-status algorithm. Before launch, replace it with authenticated database requests; enforce status calculations, append-only history, approved staff access, and role rules in the database.
- Keep the staff route lazy-loaded. Add tests for actual filter and dialog interactions, separate stock/issue transitions, history preservation, empty/error states, escaped notes, Detroit time, and the absence of network/storage writes.

## Location directory update — December 23, 2026

- The eight supplied Changing the Cycle screenshots provide 39 building headings, including combined headings such as Phelps/Sellers. They yield 59 individually described supply points in `src/student/locations.ts`, including wall dispensers and baskets. These are published placement descriptions, not live stock measurements or a physical inventory audit.
- Demo buildings are removed from the dropdown. The single selector groups the supplied locations by building. Entries describing several unlabelled rooms or floors are disabled and documented for clarification; they must not receive a guessed per-dispenser QR target.
- Fourteen grouped/ambiguous descriptions remain pending. A pending description can refer to several physical supply points, so 59 plus 14 is not a campus-wide dispenser count. Fixtures described as coming soon stay out of active choices.
- Preserve Main floor, Ground floor, and explicitly numbered floors as written. Never infer a floor from Room 108 or Room 132. Missing floor fields remain null.
- Each selectable point has an explicit stable identifier, used by `/?location=...`. Changing the dropdown updates that location link; opening a link preselects the matching point. Reject unknown identifiers and conflicting location parameters.
- The map link and its export were inaccessible in this session. All coordinates remain null; the map viewport center is not a station position. Import a WRC-provided KML/KMZ or coordinate table before implementing nearest-location calculations in the database.
- A published app URL is required before generating printable QR codes. The current package provides relative QR-link targets and local testing; it does not publish the site or create production QR labels.
- Reporting still uses the explicitly labelled unsent preview until the Supabase requests are implemented. Real names in the dropdown do not imply that reports are saved or emailed.
- Add jsdom only as a development dependency for real DOM interaction tests. `npm test` now fails when no test files are present, avoiding the previous misleading empty test run.

## User updates — December 22, 2026

These updates from Salma supersede conflicting wording in the historical sections below. The linked external document has not been updated by this change.

- Student choices: **Empty**, **Running low**, and **Needs attention**. Remove the old **Stocked** choice.
- **Needs attention** opens an optional problem note. No note is collected for Empty or Running low. Keep personal information out of notes.
- Each dispenser gets a unique location identifier in its QR link. Website visitors use the same location dropdown. Verify real locations with WRC before printing labels; use obvious placeholders until then.
- Staff have separate **Mark restocked** and **Mark issue resolved** actions. A restock clears stock warnings only; resolving a mechanical problem leaves stock warnings intact. Both record the actor and time and preserve history. Revise the database/API contract for the additional action before backend work begins.
- Do not recommend a station with an unresolved mechanical problem as an available alternative.
- Send the WRC summary **Monday at 9:00 a.m. America/Detroit**, including daylight-saving changes. The recipient inbox still needs confirmation. This is an application email job, not a ChatGPT reminder.
- The uploaded four-page **Changing the Cycle Reporting** PDF is the visual reference. Its old Stocked choice, EMU sign-in wording, and example email dates are superseded by the current requirements.
- Step 1 is a clearly labelled local student-screen preview with self-hosted Poppins. It sends no reports or emails, stores no student/device identifiers, and does not calculate live stock or nearest-location results in the browser. Backend, staff access/actions, live recommendations, weekly mail, and backup remain subsequent steps.

Last synced: Nov 1, 2026. This is a copy of the live decisions doc: https://claude.ai/artifact/W7CX9MSjbethgQopANmui8 — the live doc is the source of truth. Claude refreshes this copy each time a section locks.

## Instructions for any Claude chat in this Project
- Treat this log as the agreed plan. Do not build or set up anything whose section is not Locked.
- Owners are Salma and Ify. Confirm with them before taking any setup action.
- Flag any change that would affect the other side (student vs staff) before making it.
- Never invent real EMU locations; use clearly labeled placeholders.
- The six auth hard rules in section 3 are non-negotiable. Enforce them in the database (security rules, constraints, triggers), never only in the interface. Any code that would weaken one must be flagged, not written.
- The status rule in section 5 is calculated in the database only. Neither side re-implements it in the browser.
- Pages talk to the database only through the eight named requests in section 6. Never read or write tables directly from a page. Adding or changing a request is a foundation change that needs both owners' approval.
- All visible wording comes from the shared label list in section 7 ("dispenser" on the student side, "station" on the staff side, "WRC staff" everywhere). Use the section 7 design tokens; don't invent new colors.
- The owners do not read code. Every feature you build must ship with written tests, and every pull request must be reviewed against this log before merging. Explain changes in plain language.
- Follow the production quality & security standard in section 11 at every stage, including the "Rules Claude must follow" (11F): never call a task done with failing checks; never disable or weaken a test, lint rule, or security setting; never add a dependency without saying why; plain-English summary on every pull request; flag conflicts with this log; never touch live directly.

## How to use this doc
- **Locked**: decided by both owners. Build on it.
- **Proposed**: drafted, waiting for both owners to agree.
- **Parked**: deliberately postponed; the section says what it waits on.

## Project at a glance
v1 lets students anonymously report dispenser stock in campus restrooms, and lets WRC staff see reports and log restocks. Nothing beyond the three parts below is in scope.

- Project: EMU Changing the Cycle (CTC) dispenser stock reporting, v1
- Client: EMU Women's Resource Center (WRC)
- Owners: Salma and Ify (EMU CS). Salma builds the student side; Ify builds the staff side

**The three parts**
1. Student report page: public, anonymous, linked from "Find a Bathroom" on the CTC site. Pick a location, see its status, report its stock.
2. Staff dashboard: private, sign-in required. See every location's status and reports, log restocks.
3. Weekly summary email: sent automatically to a WRC address.

**WRC's minimum (the only fixed requirements)**
- Students can report dispenser stock.
- WRC can see what students reported.
- The data supports WRC's records, data analysis, and taking action.

Everything else about the experience and design is Salma and Ify's call. WRC has approved the general idea.

**Team design decisions from the original brief (ours to change)**
- One "Location" dropdown. Each building has 1–2 locations, shown as "Building — Floor X restroom". No separate floor or restroom dropdowns.
- Stock options: Empty / Running low / Stocked.
- After a location is picked, show its status: green = products available (no reports since last restock), amber = reported low, red = reported empty. Also show when the location was last restocked, confirmed by WRC staff (wording in section 5).
- If a location is empty or low, point the student to the nearest green location (same building first, then shortest walk).
- Student reports and staff restocks are separate, append-only records, always labeled differently in the UI.
- Never invent real EMU locations. Use clearly labeled placeholders until WRC sends the verified directory.
- Times stored in UTC, shown in America/Detroit.
- Accessible (WCAG AA), mobile-first, styled like the existing CTC site (green #2C6B36, Poppins).

## Decision tracker
| # | Section | What it decides | Status |
| --- | --- | --- | --- |
| 1 | Architecture | Where data lives, who owns the accounts, where the code lives | Locked |
| 2 | Website build & hosting | What the pages are built with and where they are hosted | Locked |
| 3 | Auth & roles | Admin vs staff, invite-only allowlist, sign-in method | Locked |
| 4 | Data model | Tables and fields both sides read and write | Locked |
| 5 | Behavior rules | Status logic, nearest-green, restock timing, abuse protection | Locked |
| 6 | API contract | The exact calls connecting the student and staff sides | Locked |
| 7 | UI & design system | Shared colors, fonts, labels, accessibility rules | Locked |
| 8 | Team workflow | Who builds which side, branches, approvals, shared code | Locked |
| 9 | Email sending | Which service and address sends sign-in codes, invites and the weekly summary | Locked |
| 10 | Sheets export | Daily archive to Google Sheets: how it runs and what it holds | Locked |
| 11 | Production quality & security standard | The rules that keep v1 secure, stable, and tested, and what enforces each | Locked |
| 12 | Foundation task breakdown | Every setup and foundation task, in order, before Salma and Ify split | Locked |

## 1. Architecture (Locked)
We're building on Supabase's free plan (Postgres + PostGIS + Auth), owned by a dedicated project Gmail, with the code in a public repo on Salma's GitHub.

Diagram (text form): Student report page (public, anonymous) sends reports and reads status → Supabase (Postgres + PostGIS for all data; Auth for invite-only staff sign-in; owned by the project Gmail) ← Staff dashboard (invite-only sign-in) logs restocks and manages staff. Supabase → daily export → Google Sheet (archive, backup, keeps Supabase awake). Supabase → weekly → summary email to WRC inbox (sender decided in section 9).

| Area | Decision | Why |
| --- | --- | --- |
| Backend and database | Supabase free plan: Postgres with PostGIS, plus Supabase Auth | Full control. PostGIS handles "nearest green location". The status rule can live in the database, so both sides read the same computed status. |
| Staff sign-in | Invite-only allowlist. Any email domain, but only pre-approved emails can sign in. Details in section 3. | Removes any need for EMU IT to approve SSO or Apps Script access. |
| Account ownership | A new dedicated project Gmail creates and owns Supabase and hosting. Salma and Ify join as members and work under their own logins. | Survives any one person leaving. No dependency on WRC's login. Shows who changed what. |
| Shared credentials | Shared Gmail password and authenticator 2FA codes live in a shared password vault. Recovery: Salma's phone and Ify's personal email. | Either owner can sign in without needing the other's phone. |
| Code | Public repo on Salma's GitHub, Ify as collaborator. No GitHub org for now. | Both get visible credit. Can be transferred to an org or WRC later with full history. |
| Archive and backup | Daily automated export of all data to a Google Sheet. Mechanics in section 10. | The free plan has no backups. WRC gets data in a format they already use. The daily run also stops Supabase from pausing. |
| Email sender | Parked until section 9. | |

**Two separate admin lists**
- Infrastructure access (Supabase, hosting, GitHub, vault): Salma and Ify. WRC is added only to pieces they actually need.
- App admins (manage the staff allowlist inside the dashboard): see section 3.

**Constraints accepted**
- Free Supabase projects pause after 7 days with no database activity and need a manual restore. The daily Sheets export counts as activity and prevents this.
- Supabase's built-in email sends only a few emails per hour. A real email provider is required (section 9).
- Salma and Ify maintain Supabase and hosting; WRC does not.
- The repo is public: the Supabase service-role key must never be committed. The public anon key is safe to commit.

**Considered and rejected**
- Google Sheet + Apps Script as the backend (Path A): depended on EMU IT confirming staff accounts and allowing restricted Apps Script web apps; less control.
- Postgres with EMU single sign-on (original Path B): IT app registration could take weeks, plus a server to host.
- Infrastructure owned by WRC's official email: the devs would need WRC's login to do anything.
- GitHub organization: not needed now; the repo can move later.

**Note for Ify: repo visibility on GitHub** — Repos you're a collaborator on never appear in your profile's Repositories tab. After your first commits, pin the repo via "Customize your pins". Commit with an email verified on your GitHub account, or your commits won't count toward your contribution graph.

## 2. Website build & hosting (Locked)
One React + TypeScript site, built with Vite, hosted free on Cloudflare under the project Gmail. Claude writes most of the code, so the tools are chosen to catch mistakes neither owner would spot by eye.

| Area | Decision | Why |
| --- | --- | --- |
| Built with | React + Vite + TypeScript | Supabase generates TypeScript types from the database. If one side changes a table, the other side's code fails to build instead of breaking for students. With Claude writing code in two separate chats, this is the main guard against the halves drifting apart. |
| Site structure | One site, two areas: `/` is the student page, `/staff` is the staff dashboard | Shared colors, fonts, labels and database code; one deploy. Students never download dashboard code: it loads only when `/staff` opens. |
| Staff area security | Protected by Supabase sign-in and security rules, not by hiding the URL | A public `/staff` address is fine. Without an approved account it shows nothing. |
| Hosting | Cloudflare (Workers Static Assets), account owned by the project Gmail | Free, unlimited static hosting. Every merge to `main` on Salma's repo deploys, whoever wrote the commit. |
| URL | Cloudflare's free subdomain during the build; a real domain once section 9 is decided | The CTC site editor gets the final URL once, so the "Find a Bathroom" link never changes. |

**Skill level** — Neither owner is comfortable with web languages yet. Claude builds; the owners learn along the way. That makes the automatic checks (types, plus a build check on every pull request, section 8) non-negotiable.

**Considered and rejected**
- Plain HTML/CSS/JS: fine for the student page, but the dashboard gets messy and nothing checks that both sides match the database.
- Next.js: needs a server and pulls toward Vercel.
- Vercel free (Hobby) plan: personal, non-commercial use only; no team collaboration; blocks deploys when the commit author isn't the account owner. Collaboration costs $20 per user per month.
- Netlify free plan: designed for one developer; projects pause when the 300 monthly credits run out.
- GitHub Pages: fallback only. Tied to Salma's personal account, no preview links for pull requests.

## 3. Auth & roles (Locked)
Staff sign in with a one-time code sent to their email, and only emails on the approved staff list can get one. The safety rules below are hard rules: enforced in the database itself, not just in the interface.

**How sign-in works**
1. An admin adds an email to the approved staff list in the dashboard.
2. The person gets an email saying they've been invited, with the staff page link.
3. They open `/staff`, enter their email, and receive a 6-digit code by email.
4. They enter the code and stay signed in on that device until they sign out.
5. An email that isn't on the approved list never receives a code.

| Area | Decision | Why |
| --- | --- | --- |
| Sign-in method | One-time 6-digit email code. No passwords. | Confirms each time that the person still controls the approved email. Nothing to remember or reset. |
| Code, not link | A code typed into the page, not a clickable sign-in link | A link breaks when the email is opened on a phone but the dashboard is on a laptop. A code works across devices. |
| Staying signed in | Signed in on that device until they sign out | No daily codes. A sign-out button is always visible, for shared computers. |
| Access check | The database checks the approved list on every request | Removing someone takes effect immediately, even mid-session. |
| Emails used | WRC staff and leads use EMU emails. Salma and Ify use personal emails as dev admins. | |

**Roles**
| | Staff | Admin |
| --- | --- | --- |
| See all locations, statuses, and student reports | Yes | Yes |
| Log a restock | Yes | Yes |
| Add or remove staff | No | Yes |
| Make someone an admin | No | Yes |

**Hard rules (enforced in the database)**
1. Only emails on the approved staff list can sign in.
2. Removing someone ends their access immediately.
3. WRC's official email is a permanent admin. It can't be removed or demoted in the app; only Salma or Ify can change it, directly in the database.
4. The last active admin can't be removed or demoted.
5. Every restock and every change to the staff list records who did it and when.
6. Students never have accounts.

**Starting admins**
- WRC official email (permanent admin)
- Current WRC lead (EMU email)
- Salma (personal email, dev admin)
- Ify (personal email, dev admin)

**Consequence: email setup moves earlier** — Every sign-in sends an email, so section 9 (email sending) must be set up before staff can test sign-in, not just before launch. Until then, Salma and Ify can test with Supabase's built-in email, which sends only a few per hour.

**Considered and rejected**
- Email + password: staff must remember and reset passwords, and it never re-confirms they still control the email.
- Clickable sign-in links: break when the email and the dashboard are on different devices.

## 4. Data model (Locked)
Six tables hold everything; both sides read and write the same ones. Status is never stored: the database calculates it from reports and restocks every time it's asked.

| Table | One row is… | What it stores |
| --- | --- | --- |
| Buildings | a campus building with dispensers | Name |
| Locations | one restroom with one dispenser | Its building, floor, an optional short description of where it is (used when the floor alone isn't enough), map coordinates, placeholder flag, active flag |
| Student reports | one anonymous report | Location, level (Empty / Running low / Stocked), time (UTC) |
| Staff restocks | one restock by WRC | Location, time (UTC), which staff account did it, optional staff note |
| Approved staff | one person allowed to sign in | Email, role (staff or admin), active or removed, permanent-admin flag, who added them and when |
| Staff list history | one change to the approved list | Who changed what, and when |

**Rules**
1. Status is calculated, never stored. Both sides always see the same answer, and it can't go stale. The exact rule is in section 5.
2. One location = one dispenser. A restroom has one dispenser; a second dispenser means a second location, named by where it actually is.
3. Student reports hold nothing about the student: no name, IP address, or device info.
4. Reports and restocks can't be edited or deleted in the app. Mistakes are corrected by adding a record, never by changing one.
5. Locations are never deleted, only marked inactive. Old reports keep pointing to them; they leave the dropdown.
6. Data is kept forever. Years of reports stay far under the free plan's 500 MB, and the Sheets export holds a copy.

**Where location data comes from**
- Building names: the official Changing the Cycle list on the EMU website.
- Restrooms within each building (floor, description, coordinates): WRC's verified list. Until it arrives, restrooms are clearly labeled placeholders ("Placeholder restroom — Floor 1") with obviously fake coordinates and the placeholder flag set.
- The site doesn't launch while any placeholder is active.

**Not stored (out of scope for v1):** student comments, photos, product types (pads vs. tampons), dispenser vs. basket type, or anything else beyond the three parts.

## 5. Behavior rules (Locked)
A location's status is the worst Empty or Running low report since its last restock, and only a WRC restock resets it. The database calculates this, so the student page and the dashboard always agree.

**Status**
- Only student reports after the most recent restock count.
- Red if any of those reports says Empty.
- Amber if none say Empty but any say Running low.
- Green otherwise.
- The status holds until WRC logs a restock.

Why not "latest report wins": dispensers don't refill themselves, only WRC restocks. Under "latest wins", one wrong "Stocked" report would hide a real empty. Under this rule a false report can only make things look worse, and the next restock clears it.

| Area | Rule |
| --- | --- |
| Student "Stocked" reports | Recorded, shown to staff as confirmation, counted in the weekly summary. Ignored in the status calculation. Green means no Empty or Running low reports since the last restock. |
| Last restocked | Shown to students in relative words, followed by "· confirmed by WRC staff": Restocked today / yesterday / this week (2–7 days) / this month (8–30 days) / over a month ago; never restocked: "No restock recorded yet". Days counted in America/Detroit time. The staff dashboard always shows the exact date and time. WRC logs an initial restock for every location at launch. |
| Nearest green location | Another green location in the same building first; otherwise the closest green location by straight-line distance from coordinates. Students see the name only, not a distance. If nothing is green, the page points to WRC. |
| Logging a restock | Time recorded = the moment staff tap "Mark restocked". No backdating. A confirmation step names the location first, since a mistaken restock can only be fixed by Salma or Ify in the database. |
| Spam protection | Hidden trap field (bot submissions silently dropped); one report per location per device every 10 minutes; database cap of 30 reports per location per hour. |
| Free text | None on the student form: a location and a level only. Staff can add an optional note when logging a restock (section 7). |

**Why relative restock wording** — A student needs to know whether a restock was recent, not the exact minute. Relative words read faster on a phone, and an occasional gap between restocks doesn't look alarming. Showing it at all keeps green honest: green only means no problem has been reported since that restock. Staff still see exact times.

## 6. API contract (Locked)
Both pages talk to the database only through eight named requests; neither reads or writes tables directly. The hard rules, the status calculation, and the spam limits live inside those requests, so neither side can skip or re-implement them.

| Request | Who can call it | Sends | Gets back |
| --- | --- | --- | --- |
| Get location statuses | Anyone (student page) | Nothing | Every active location: label, building, status, last restocked time, nearest green location, placeholder flag |
| Submit report | Anyone (student page) | Location, level, hidden trap field | That location's updated status |
| Get staff overview | Signed-in staff | Nothing | Every location: status, last restock and who did it, counts of each report type since that restock, latest report time |
| Get recent activity | Signed-in staff | How many items | One feed of student reports and staff restocks, each labeled as one or the other |
| Log restock | Signed-in staff | Location, optional note | That location's updated status |
| List, add, remove, or change staff | Admins only | Email, role | The updated staff list; hard rules 3–5 enforced inside |
| Weekly summary data | The email job only | Date range | Totals for the email |
| Export data | The Sheets job only | Nothing | All rows for the archive |

Students can read nothing else: no raw reports, no restock records, no staff names or emails.

**Shared conventions**
- Fixed codes: status is always `green` / `amber` / `red`; level is always `empty` / `low` / `stocked`. The words people see come from section 7, so wording can change without touching the database.
- Times: every request returns UTC. Both pages convert to America/Detroit with one shared helper.
- Errors: every request fails with a plain message the page can show, such as "Too many reports for this location, try again later."

**Build order**
1. Foundation first, built together before splitting: the six tables, security rules, the eight requests, placeholder data, and the generated TypeScript types.
2. Then split: the student side and the staff side each build only pages on top of the foundation.
3. Later foundation changes need both owners' approval (mechanics in section 8).

## 7. UI & design system (Locked)
The existing mockups set the look; this section is the guide for redesigning them during development. Both sides share one set of colors, fonts, and labels.

**Design system (from the mockups)**
| Token | Value |
| --- | --- |
| Brand green | `#2C6B36`, hover `#22562B` |
| Text | `#17201B`; secondary `#4A564F` and `#5B665F` |
| Page background | `#F4F6F4`; cards white with `#D5DBD7` borders |
| Focus outline | 3 px `#1D4F91` |
| Status: red | text `#A1260D` on `#FDECE8` |
| Status: amber | text `#7A4B00` on `#FFF1D1` |
| Status: green | text `#1B5E3A` on `#E4F3EA` |
| "Staff confirmed" chip | white on `#1D4F91` |
| Font | Poppins |
| Shape | Corners 8–12 px; buttons and tap targets at least 44 px |

Every text/background pair was checked: the lowest is 5.5:1, above the 4.5:1 WCAG AA minimum.

**Words (one shared label list in the code)**
| Concept | Student side | Staff side |
| --- | --- | --- |
| The thing being reported | dispenser | station |
| Who restocks | WRC staff | WRC staff (volunteers sent by WRC count as staff) |
| Green | Products available | Products available |
| Amber | Reported running low | Reported running low |
| Red | Reported empty | Reported empty |
| Record labels | — | "Student report" (grey outline chip) and "Staff confirmed" (solid blue chip) |

**Accessibility rules**
- Status is always a word plus a badge, never color alone.
- WCAG AA contrast, a visible focus outline, real form controls, tap targets of at least 44 px.
- The student page is designed for phones first.

**Decisions**
- No dispenser vs. basket distinction. Every location is simply a place that needs refilling.
- Optional staff note on restock (for example, "only pads needed"). Staff-only, never shown to students. Added to the Staff restocks table (section 4).

**Mockup changes to make during development**
| Screen | Change |
| --- | --- |
| Student page | Restock and report times in relative words (section 5) |
| Student page | Remove "About N min walk" and "Open in campus map"; show the nearest green dispenser's name only |
| Student page | "station" becomes "dispenser"; "volunteers" becomes "WRC staff"; remove the dispenser/basket line |
| Dashboard | Status follows section 5 (worst report since restock), not the latest report; rename "Latest reported status" to "Status" |
| Dashboard | Remove the "Stocked (student report)" filter; filters are green, amber, red, needs attention, all |
| Dashboard | Replace "Signed in with EMU sign-in" with the email-code sign-in; remove the dispenser/basket line; keep the optional note |
| Weekly email | Sender per section 9; status follows section 5; remove the dispenser/basket line |
| Entry link | "basket or dispenser" and "volunteers" become "dispenser" and "WRC staff"; button reads "Report a dispenser" |

**Screens still to design (during development)**
- Staff sign-in: enter email, then the 6-digit code.
- Admin "Manage staff": list, add, remove, change role, with the permanent-admin and last-admin rules visible.
- Edge cases: the 10-minute cooldown message, no green dispenser anywhere, and the placeholder notice.

## 8. Team workflow (Locked)
Salma builds the student side and Ify builds the staff side, on top of a foundation they build together first. Neither owner reads code: automated checks and a Claude review are the safety net, and "approval" means trying the preview link.

**Who builds what**
| Piece | Owner |
| --- | --- |
| Foundation: tables, security rules, the eight requests, placeholder data, shared labels and design tokens | Salma and Ify together, first |
| Student page (`/`) and entry-link wording | Salma |
| Daily Sheets export | Salma |
| Staff dashboard (`/staff`): sign-in, overview, restock, manage staff | Ify |
| Weekly summary email | Ify |

**Repo layout**
- `src/student/`: Salma's.
- `src/staff/`: Ify's.
- `src/shared/`: label list, design tokens, time helper, generated database types. Jointly owned.
- `supabase/`: tables, rules, and the eight requests as files. Jointly owned.
- `docs/decisions.md`: a copy of this log, so the repo explains itself.

**Branches and pull requests**
1. `main` is protected; nobody pushes to it directly.
2. Each feature gets its own branch (for example `student/report-form` or `staff/restock-dialog`). On it you can commit, push, and test freely.
3. Every push runs the automated checks (below) and builds a preview link of the site for that branch.
4. Before merging, ask Claude to review the changes against this log.
5. Own-folder changes (`src/student/` or `src/staff/`): merge once the checks pass and you've tried the preview link. No approval needed.
6. Shared changes (`src/shared/` or `supabase/`): the other owner opens the preview link and confirms their side still works. That click-through is the approval.
7. Merging into `main` deploys to Cloudflare automatically.

**What the automated checks are** — GitHub runs them on every push; nobody has to do anything. Each pull request shows a green tick or a red X, and a red X blocks merging.
| Check | What it catches |
| --- | --- |
| Type check | Code that doesn't match the database or the eight requests |
| Build | A site that won't compile |
| Written tests | Broken rules, e.g. "a report after a restock turns the location red", "a removed staff member can't log a restock", "the last admin can't be removed", "the 31st report in an hour is rejected" |

Claude writes the tests as part of each feature: every feature ships with tests. The foundation's tests cover the six hard rules, the status rule, and the spam limits.

Keep pull requests to one feature and review each other's within a day, so nobody waits.

**Two Supabase projects** — One Supabase organization, owned by the project Gmail, with Salma and Ify as members of both projects inside it.
| Project | Used for | Data | Staff accounts |
| --- | --- | --- | --- |
| dev | Building and testing | Placeholders and test reports | Test accounts |
| live | The real site | Real reports | Real WRC staff |

- Each project has its own database, URL, keys, accounts, and settings.
- Database changes are files in `supabase/`, applied to dev while building and to live only after merging.
- Dev may pause after a quiet week; waking it is one click. Live stays awake through the daily export.
- The two projects use the project Gmail's two free slots. At setup, check whether making Salma and Ify organization owners counts against their personal free limits; if it does, give them the member role instead.

**Secrets**
- The Supabase URL and public key are safe in the repo.
- The service-role key lives only in Supabase, Cloudflare and GitHub secret settings, and the vault. Never in code.
- Never paste secret keys into a Claude chat.

**Working with Claude**
- Each owner works in their own chat inside the WRC Project, so every chat starts with this log.
- If Claude proposes changing something outside your folder, stop and raise it with your partner first.
- When a decision changes, update this doc first, then the code.

## 9. Email sending (Locked)
Resend's free plan sends every email from a project domain named after the program's new name, and replies go straight to WRC's inbox.

| Area | Decision |
| --- | --- |
| Provider | Resend free plan: 100 emails a day, 3,000 a month, up to 3 domains. Far above what sign-ins, invites, and one weekly summary need. Supabase sends its sign-in codes through it. |
| Domain | One project domain, bought through Cloudflare under the project Gmail. About $11 a year, split between Salma and Ify. Auto-renew on. |
| Domain name | The program's new official name (WRC is renaming it from "Changing the Cycle"). Ify confirms the name with WRC before buying. |
| What the domain is for | The sending address for all emails, and the permanent URL for the student page (section 2). |
| Until it exists | Dev testing uses Supabase's built-in email (a few per hour). |
| EMU IT subdomain | Not pursued. |

**Emails sent**
| Email | To | From | Replies go to |
| --- | --- | --- | --- |
| Sign-in code | The staff member signing in | Program name `<no-reply@domain>` | Nobody |
| "You've been added" invite | New staff member | Program name `<reports@domain>` | WRC's emich.edu inbox |
| Weekly summary | WRC's address (waiting on WRC) | Program name `<reports@domain>` | WRC's emich.edu inbox |

"Reply-to" is a setting on each email, so replies land directly in WRC's inbox. No forwarding to set up and no WRC login needed.

**Timing** — Buy the domain once WRC confirms the new name, and before staff testing or giving the CTC site editor the link. Changing domains later is possible, but means re-verifying email and updating the CTC link and staff bookmarks.

**Considered and rejected**
- EMU IT subdomain: most official-looking, but brings back the IT dependency removed in section 1.
- Sending through WRC's own account: needs WRC's login.

## 10. Sheets export (Locked)
A daily Google Apps Script job, owned by the project Gmail, copies all live data into a Google Sheet. It serves as WRC's archive, the backup, and the request that keeps live Supabase from pausing. Salma owns it.

| Area | Decision | Why |
| --- | --- | --- |
| What runs it | Apps Script attached to the Sheet, with a daily timer, under the project Gmail. Its code is also kept in the repo (`export/`). | Lives next to the Sheet; no extra Google setup. Its timer never expires, whereas GitHub disables scheduled jobs on public repos after 60 days without repo activity. It calls Supabase from outside, which counts as activity. |
| Access key | A dedicated export-only key, stored in the script's private settings | If it leaked it could only read the export; the master service-role key never leaves Supabase. |
| What it holds | One tab per table, fully overwritten each day. Times in both Detroit and UTC columns. A "last exported" cell on the first tab. | Always matches the database exactly; easy to see it's working. |
| Who can see it | Owner: project Gmail. Edit: Salma and Ify. View only: WRC's official email and the current lead. | Anything typed into it is wiped by the next overwrite, so WRC copies it (File → Make a copy) for analysis. |
| Schedule | Daily at 3 AM Detroit time | Quiet hours. |
| Failures | Google emails the project Gmail; that inbox forwards to Salma and Ify | A failure is noticed before Supabase pauses a week later. |
| Restoring | Manual, done by Salma and Ify with Claude | Rare; proven by a restore drill once a term (section 11). |

All six tabs are visible to WRC, including staff emails: anyone with access to the backup should be able to see who's approved. View-only is deliberate: nobody edits the backup, not even Salma or Ify, so it stays a reliable copy. Failure forwarding is required, not optional.

**Who does what** — Salma owns this. Claude writes everything; Salma does the clicks that need the project Gmail.
| Step | Salma | Claude |
| --- | --- | --- |
| 1. Export request | — | Adds the "Export data" request to the database (section 6), accepting only the export key. Database tests prove it rejects any other key. |
| 2. Export key | Creates the key in live Supabase following Claude's steps, stores it in the vault | Writes the steps |
| 3. Sheet and script | Signs in to the project Gmail, creates the Sheet, opens Apps Script, adds the code, pastes the export key into the script's private settings | Writes the script (also saved in `export/` in the repo) and exact click-by-click steps |
| 4. Timezone and schedule | Sets the script's timezone to America/Detroit; runs the setup function once | The setup function creates the daily 3 AM trigger itself |
| 5. Sharing | Shares the Sheet: Ify as editor; WRC's official email and the lead as viewers | Writes the steps |
| 6. Failure forwarding | Sets the project Gmail to forward Google's failure emails to Salma and Ify | Writes the steps |
| 7. Check it works | Runs the export once by hand, then confirms the "last exported" cell updates the next morning | Writes a one-click test run |

The script writes one tab per table: Buildings, Locations, Student reports, Staff restocks (with notes), Approved staff, Staff list history. Each tab is cleared and rewritten in full every run.

## 11. Production quality & security standard (Locked)
v1 goes live to real students, so it must be secure by default, tested automatically, and recoverable. Nobody reads the code, so every rule below names what enforces it: machines first, Claude second, people last. Built from the OWASP Top 10 (2025), Supabase's production checklist, GitHub's security features, Supabase's database-testing guide (pgTAP), and Cloudflare's header settings.

**A. Security**
| # | Rule | Enforced by |
| --- | --- | --- |
| A1 | Every table has row-level security, denying everything by default. Pages only use the eight requests (section 6). Broken access control is OWASP's #1 risk. | Database tests; Supabase's Security Advisor must be clean before each release |
| A2 | Every request checks its inputs inside the database: allowed values only, location exists and is active, note length capped. The page is never trusted. | Database tests |
| A3 | No secrets in code. GitHub secret scanning and push protection are on, so a commit containing a key is blocked. | GitHub settings |
| A4 | Few dependencies, versions locked. Dependabot alerts and updates, dependency review, and CodeQL code scanning are on; a pull request adding a known-vulnerable package is blocked. (Supply-chain failures are OWASP's #3.) | GitHub settings, free for public repos |
| A5 | Security headers on every page: a strict Content-Security-Policy (only this site, Supabase, and Sentry; the site can't be framed), HSTS, nosniff, a strict Referrer-Policy, and a Permissions-Policy turning off camera, microphone, and location. | Cloudflare `_headers` file; an automated test checks them |
| A6 | Nothing typed by a user is ever rendered as HTML. The staff note is shown as plain text. | Lint rule that blocks raw-HTML rendering |
| A7 | Sign-in codes expire within 1 hour; Supabase's sign-in rate limits stay on; email goes through the custom provider (section 9). | Supabase settings, on the release checklist |
| A8 | Two-factor sign-in on every behind-the-scenes account: project Gmail, both GitHub accounts, Supabase, Cloudflare, Resend, UptimeRobot, Sentry. This covers the developer dashboards, not staff sign-in to the app, which already uses email codes. Salma and Ify are both owners everywhere, so no single point of failure. | Setup checklist (section 12) |
| A9 | Live Supabase: SSL enforced, direct database connections restricted, no test data or test accounts. | Release checklist |
| A10 | No tracking, analytics, or third-party scripts beyond Sentry. The Poppins font is served from the site itself, not from Google. | Content-Security-Policy blocks anything else |

**B. Code quality**
| # | Rule | Enforced by |
| --- | --- | --- |
| B1 | TypeScript in strict mode; no untyped escape hatches. | Type check in CI |
| B2 | One formatter and one lint ruleset for the whole repo. | Lint check in CI |
| B3 | Every screen handles loading, success, empty, and error states. A failed request shows a plain message, never a blank page or a crash (OWASP 2025's #10, "mishandling of exceptional conditions"). | End-to-end tests; Claude review |
| B4 | No errors or warnings in the browser console in the production build. | End-to-end tests fail on console errors |
| B5 | Each rule lives in exactly one place (the database or `src/shared/`), never copied between sides. | Claude review |
| B6 | No unfinished or "TODO" code merged into `main`. | Claude review |

**C. Testing (all automatic, all block merging)**
| # | Test type | Must cover |
| --- | --- | --- |
| C1 | Database tests (pgTAP), run against a throwaway local copy of the database, never live | The six hard rules, every status case, nearest-green, the spam limits, students blocked from all tables, staff blocked from admin actions |
| C2 | Unit tests | Shared helpers: relative restock wording, Detroit time, labels |
| C3 | End-to-end tests (a real browser clicking through) | Student reports a dispenser; staff signs in, restocks, adds a note; admin adds and removes staff; error states |
| C4 | Accessibility tests | Zero automated WCAG 2.2 AA violations on every page. Automated tools catch only part, so a manual keyboard and screen-reader pass is on the release checklist. |
| C5 | Performance | The student page loads fast on a phone; Lighthouse performance and accessibility scores of 90+. |

Every rule in this log has at least one test. A test is never deleted or weakened to make a change pass.

**D. Releasing**
- Database changes only through migration files in the repo. The live database is never edited by hand in the dashboard.
- Migrations go to dev first, then to live after merging, and each one notes how it would be undone.
- `main` is always deployable; each branch has its own preview link.
- A bad release is rolled back to the previous version on Cloudflare.
- Release checklist (before launch and before each major change): Supabase Security and Performance Advisors clean; headers check passes; manual accessibility pass on a phone; no placeholders active; staff list set; domain and email verified; backup export working.

**E. Running it after launch**
- Uptime monitoring: UptimeRobot, free plan. Up to 50 monitors checked every 5 minutes, email alerts, commercial use allowed. Checks the student page and the database; alerts go to the project Gmail, forwarded to Salma and Ify. About 10 minutes to set up under the project Gmail.
- Error tracking: Sentry, free Developer plan. 5,000 errors a month and one user, so it uses the project Gmail login. Records crashes in visitors' browsers, with no personal data. Claude adds it to the code and allows it in the security headers.
- Restore drill, once a term: proves the backup actually works. Claude loads the backup Sheet into the dev database; Salma and Ify confirm the data looks right in dev.
- Runbook (`docs/runbook.md`): a plain-English emergency guide with step-by-step instructions for when something breaks (site down, Supabase paused, emails stop, export fails, a key leaks), written so either owner or a future maintainer can follow it without reading code. Claude writes it during the foundation.
- Updates: Dependabot's update pull requests are reviewed by Claude and merged monthly.
- The owners' part: testing the real experience on preview links and before every release. That is the human check; everything else is automated or done by Claude under the rules below.

**F. Rules Claude must follow**
1. Never call a task done until all checks pass. Show the result.
2. Never disable or weaken a test, lint rule, or security setting to make something pass. Report the problem instead.
3. Never add a dependency without saying why; prefer none.
4. Every pull request gets a plain-English summary: what changed, which decisions it touches, how it was tested.
5. Flag any conflict with this log instead of resolving it silently.
6. Never touch the live database or live settings directly; only through migrations and the release process.

## 12. Foundation task breakdown (Locked)
Ify sets up the accounts, Salma sets up the repo, then they alternate until the foundation is done. Every phase has exactly one owner; the next phase starts when its owner texts the other that the phase's "done when" line is met.

**Order** — Phase 1 Accounts (Ify) → Phase 2 Repo (Salma) → Phase 3 Database (Ify) while Salma does Phase 4a Look and wording at the same time → Phase 4b Data layer (Ify, needs 3 and 4a) → Ready to split. Phase 5 (domain and email, Ify) and Phase 6 (operations) run alongside, whenever their inputs arrive.

**Working remotely**
- When a phase's "done when" is met, its owner texts the other: "Phase N done."
- The next owner starts a chat in the WRC Project and asks Claude to begin Phase N+1. Claude first reads this log and checks that the previous phase's "done when" really holds.
- Tick the boxes in the live doc as tasks finish, so it always shows where things stand.

**Next step: Phase 1, owned by Ify.**

**Phase 1: Accounts and access. Owner: Ify. Needs: nothing.**
- [ ] Project Gmail, with 2FA through an authenticator app. Recovery: Salma's phone and Ify's personal email.
- [ ] Bitwarden free organization: store the project Gmail password, 2FA codes, and backup codes; invite Salma.
- [ ] Project Gmail forwards everything to Salma and Ify.
- [ ] Supabase: organization under the project Gmail, 2FA on, Salma and Ify invited (see the free-limit note in section 8), dev and live projects created.
- [ ] Cloudflare: account under the project Gmail, 2FA on, Salma and Ify invited.
- [ ] UptimeRobot and Sentry: accounts under the project Gmail, 2FA on. (Monitors get added later, in Phase 6.)
- [ ] 2FA on Ify's own GitHub account.
- [ ] Done when: Salma has accepted the vault invite and can open Supabase and Cloudflare.

**Phase 2: Repo setup. Owner: Salma. Needs: Phase 1.** Claude builds everything; Salma does the GitHub clicks because it's her repo.
- [ ] 2FA on Salma's GitHub account.
- [ ] Site skeleton: React + Vite + TypeScript in strict mode, the folder layout from section 8, one formatter and lint ruleset.
- [ ] `docs/decisions.md` (this log), a README, and a project instructions file pointing Claude to the log.
- [ ] Automated checks: type check, lint, build, unit tests, database tests on a throwaway local database, browser and accessibility tests.
- [ ] GitHub settings: protect `main` (checks must pass), mark `src/shared/` and `supabase/` as jointly owned, turn on secret scanning and push protection, Dependabot, dependency review, and CodeQL.
- [ ] Connect Cloudflare to the repo (Salma approves Cloudflare's access to her GitHub): `main` deploys the live site, other branches get preview links. Add the security headers file.
- [ ] Done when: an empty pull request shows all checks green and a working preview link.

**Phase 3: Database foundation. Owner: Ify. Needs: Phase 2.** Built as files in `supabase/` and merged through a pull request. It's a shared folder, so Salma does the preview click-through.
- [ ] The six tables (section 4), with PostGIS and row-level security denying everything by default.
- [ ] The status calculation and nearest-green rule (section 5).
- [ ] The eight named requests (section 6), each checking its inputs, with the spam limits.
- [ ] Staff sign-in rules: only approved emails get codes; permanent admin; last-admin protection; history of every change (section 3).
- [ ] Clearly labeled placeholder data in dev, plus test staff accounts for Salma and Ify.
- [ ] Database tests for every hard rule, status case, spam limit, and access rule. Each is shown failing when its rule is broken on purpose.
- [ ] Generate the TypeScript types into `src/shared/`.
- [ ] Done when: all database tests pass, and Supabase's Security Advisor shows no issues on dev.

**Phase 4a: Look and wording. Owner: Salma. Needs: Phase 2. Runs at the same time as Phase 3.**
- [ ] Design tokens and self-hosted Poppins (section 7).
- [ ] The shared label list (section 7's words).
- [ ] The time helper for relative restock wording, with unit tests.
- [ ] The app shell: `/` and `/staff`, with the staff area loading only when opened.
- [ ] Sentry wired into the app for error tracking.
- [ ] Done when: the preview link shows an empty, brand-styled shell at both `/` and `/staff`.

**Phase 4b: Data layer. Owner: Ify. Needs: Phases 3 and 4a.**
- [ ] A database helper that exposes only the eight requests, using the generated types.
- [ ] Shared loading, empty, and error components.
- [ ] Done when: an automated test calls each of the eight requests against dev and gets the expected answer or refusal.

**Ready to split** — Phases 1–4b done, every check green on `main`. First task on each side: Salma, a bare student page listing placeholder dispensers and their statuses; Ify, a bare staff sign-in using the email code (Supabase's built-in email until Phase 5).

**Phase 5: Domain and email. Owner: Ify. Needs: the program's new name from WRC.**
- [ ] Confirm the new name with WRC.
- [ ] Buy the domain on Cloudflare under the project Gmail; split the cost with Salma; auto-renew on.
- [ ] Resend account under the project Gmail with 2FA; verify the domain; connect it to both Supabase projects; sign-in codes expire within 1 hour (Claude writes the steps).
- [ ] Point the live site at the domain.

**Phase 6: Operations. Before launch.** The behind-the-scenes jobs that keep the live site healthy: backup export, alerts, and the emergency guide. Students never see them.
- [ ] Sheets export, section 10 steps 1–7. Owner: Salma.
- [ ] UptimeRobot monitors on the live site and database, alerting the project Gmail. Owner: Ify, once the domain is live.
- [ ] The runbook, `docs/runbook.md`. Owner: Ify; Claude writes it, Ify checks that it reads clearly.

Launch itself (real locations from WRC, the staff list, the CTC link, the release checklist in section 11) comes after both sides are built.

## Waiting on others
### Waiting on WRC
| Item | Blocks |
| --- | --- |
| Verified restroom list per building (floor, where it is, coordinates) | Real data; placeholders until then |
| Recipient email for the weekly summary | Section 9 setup |
| Authorized staff list | First invites |
| Email send day and time | Weekly summary schedule |
| CTC site editor's contact | Adding the link from "Find a Bathroom" |
| The program's new official name (Ify confirming) | Buying the domain; final URL and sending address |

No longer needed from WRC: a WRC-owned account (replaced by the project Gmail) and EMU IT sign-in confirmation (replaced by invite-only sign-in).

### Open questions for the team
- Screen mockups live in the "Changing the Cycle Reporting" design canvas (https://claude.ai/artifact/EGr2Ey3yPEkQfid5pHpen8): entry link, student report page, staff dashboard, weekly email. Redesigned during development, following section 7.

## Change log
| Date | Change |
| --- | --- |
| Nov 1, 2026 | Section 12 (Foundation task breakdown) locked: phases 1–6 (4a and 4b as separate steps), one owner each. Ify: accounts, database, data layer, domain and email. Salma: repo, look and wording, Sheets export. Phases hand off by text. All sections now locked. |
| Nov 1, 2026 | Section 11 (Production quality & security standard) locked: OWASP-based security rules, code quality, automated testing, release process, UptimeRobot and Sentry monitoring, restore drills, runbook, rules for Claude. Section 12 (Foundation task breakdown) drafted. |
| Nov 1, 2026 | Section 10 (Sheets export) locked: daily 3 AM Apps Script export under the project Gmail, export-only key, view-only for WRC including staff emails, failure forwarding required, step-by-step split between Salma and Claude. |
| Nov 1, 2026 | Section 9 (Email sending) locked: Resend free plan, one project domain named after the program's new name, cost split between Salma and Ify, replies go straight to WRC's inbox. |
| Nov 1, 2026 | Section 8 revised: owners don't review code. Own-folder changes merge after checks pass and a preview check; shared changes need the other owner's preview click-through; Claude reviews every pull request against this log. A foundation task breakdown section added. |
| Nov 1, 2026 | Section 8 (Team workflow) locked: Salma owns the student side and Sheets export, Ify owns the staff side and weekly email, foundation built together, approval only for merges into `main`, dev and live Supabase projects. |
| Nov 1, 2026 | Section 7 (UI & design system) locked: mockup look as the design system, shared word list ("dispenser" for students, "station" for staff, "WRC staff" everywhere), no dispenser/basket distinction, optional staff restock note, mockup changes listed for development. |
| Nov 1, 2026 | Section 6 (API contract) locked: eight named requests, no direct table access, fixed status and level codes, UTC times, foundation built together before splitting. |
| Nov 1, 2026 | Clarified that WRC's only fixed requirements are the minimum (students report, WRC sees reports, data supports records and action); the rest of the brief is the team's own design. Restock wording changed to relative ("Restocked this week"). |
| Nov 1, 2026 | Section 5 (Behavior rules) locked: worst report since last restock sets status, "Stocked" ignored for status, last-restocked shown to students, nearest-green rule, restock confirmation, spam limits, no free text. |
| Nov 1, 2026 | Section 4 (Data model) locked: six tables, status calculated not stored, one location per dispenser, building names from the official CTC page, restrooms from WRC. |
| Nov 1, 2026 | Section 3 (Auth & roles) locked: one-time 6-digit email codes, approved staff list, staff vs admin roles, six hard rules. Email setup (section 9) pulled forward. |
| Nov 1, 2026 | Section 2 (Website build & hosting) locked: React + Vite + TypeScript, one site with `/` and `/staff`, Cloudflare hosting under the project Gmail. |
| Nov 1, 2026 | Doc created. Section 1 (Architecture) locked: Supabase, project Gmail ownership, repo on Salma's GitHub, vault + 2FA, daily Sheets export. Email sending parked. |


## December 25, 2026 — database-connected website only

The owner's current instruction retires the unsent student preview and simulated staff dashboard. Both public and staff routes now require the database connection. An absent configuration or an old `demo` setting produces a clear setup error, never sample data or local-only action success. The staff dashboard requires an authenticated database overview and uses server-provided status and summary counts. Only test fixtures retain sample state.

Student dropdown options and staff building filters are derived from the returned database directory. Newly configured buildings do not require a frontend catalog change. Unconfirmed catalog descriptions remain informational; no unverified stations or coordinates are invented.

The Mac installer backs up managed files and existing `.env.local` outside the Git project, preserves unrelated environment settings, creates a feature branch and applies only public connection values. It runs tests and a read-only API check. It neither changes hosted database schema nor sends any email.

Custom SMTP, the two code templates and a six-digit OTP setting were saved in Supabase on December 24. Actual email delivery and the first real staff browser session still require verification. WRC report alerts, weekly mail and backups remain off until the previously agreed review/setup.

The current connected project remains `heraccess-dev`, with persisted records rather than simulated status. A production URL, organizational ownership, the permanent WRC inbox and confirmed coordinates are still required for a campus launch. The owner's target for a working website is within two weeks (January 8, 2027).
