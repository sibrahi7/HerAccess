# WRC staff access — connected website

The student and staff screens can now use the development database. The staff page requires an approved email and its emailed code. Admins can manage the approved staff list; staff can review reports, record restocks, and resolve technical issues. No WRC report notification or invitation is sent by this update.

## Connect your Mac

Both pages now use the database exclusively. The connected update includes `START-HERE.md` and an installer. It backs up existing source and configuration outside Git, switches to a new feature branch if needed, preserves other environment settings, and sets the public URL/key and database mode in `.env.local`.

The installer runs app tests, installer safety tests, type checking, a build and a read-only API connection check. Run `npm run dev` from the project afterward. Open Vite's actual Local URL plus `/staff`. You should see **Staff sign in**. If settings are missing or still request demo mode, the route shows a setup error instead of simulated reports.

For an existing correctly installed checkout, use `npm run check:connection` to test the public directory and confirm that anonymous staff access is denied. It sends no emails and creates no report.

## Email-code settings

Project dashboard: https://supabase.com/dashboard/project/hwwfbgvefamibiccvqsk

As verified in the dashboard on December 24, 2026: custom SMTP is saved, both first-time and returning-user email templates display `{{ .Token }}`, email confirmation remains enabled, and email OTP length is **6** with a **3600-second** expiration. The SMTP password stays encrypted in Supabase settings; it is not part of the code or update archive. Actual inbox delivery and a browser session have not yet been verified.

Sign in with an approved inbox you control. Do not request a code for Kimberly while testing your own access. Keep sign-in codes and sender credentials out of chat and Git.

Use the actual local app URL while testing; the usual address is `http://localhost:5173`, with `/staff` as a redirect URL. Configure the actual deployed site URL when publishing. The six-digit flow verifies the code inside the website.

References: [Passwordless email sign-in](https://supabase.com/docs/guides/auth/auth-email-passwordless), [Custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp).

Weekly summaries and report notifications remain off. Saving SMTP settings only configures staff sign-in email delivery; it does not enable report emails or email jobs.

## Staff and administrator behavior

- Each person uses their own approved email; no shared password is used.
- Admins see **Manage staff access**. They can approve an email, choose staff or admin, remove access, or restore it. Every change requires confirmation and is audited in the database.
- Standard staff see station data and the two independent actions, with a separate confirmation and optional staff note. They cannot manage the staff list.
- The database blocks removal/demotion of the last active admin and of a designated permanent admin, even if someone bypasses the interface.
- Designate WRC's confirmed official inbox as the permanent organizational admin before a live launch. The development administrator list was configured server-side and is not included in this public document.

To test connected reports, submit a report on `/`, sign in on `/staff`, and choose **Refresh updates**. The updated status comes from the database. A restock clears stock warnings but preserves a technical issue; a repair closes the issue while preserving stock status. Refreshing the browser retains saved database records.

## What was verified

- 145 app tests cover the original screens plus configuration, response validation, Auth controls, admin confirmations and connected reporting.
- 29 database checks run against this development database cover default-deny access, approval rules, immediate denial after removal, audit history, the last/permanent-admin guards, append-only records, the hourly cap, and independent restock/repair state. Their temporary test accounts and reports were rolled back.
- A real anonymous HTTP request returns all 59 locations. An anonymous staff-overview HTTP request is denied.
- Security, performance and health checks completed. Their remaining informational notes reflect deliberately policy-free default-deny tables and a not-yet-used directory index; no critical or warning issue was reported at that check.

The reusable SQL verification is `supabase/tests/foundation.sql`, intended for a clean development database with the source directory seeded. Run it as the database owner; it wraps its fixtures in a rollback. The app test suite does not silently substitute those SQL checks with browser mocks.

## Browser acceptance check

1. Start Vite and open `/staff`. Request a code using your own approved inbox and sign in.
2. On `/`, select the exact station that you are checking. Confirm its location before submitting a truthful report. The success screen must say **Your report was saved**, not preview.
3. On `/staff`, choose **Refresh updates**. Confirm the same station and report appear. Reload the page and verify they remain.
4. Verify restock and repair confirmation separately using an authorized test workflow. Both actions are append-only and audited; do not confirm an actual campus restock or repair unless it occurred.
5. Sign out; reloading `/staff` must show the sign-in form. Unapproved emails must not gain dashboard access.

Controlled test records should be clearly identified in a dedicated test station/project. The read-only installer checks deliberately leave the 59 real-named stations unchanged.

## Before sharing outside development

The deployed site URL, actual email-code delivery, the permanent WRC inbox, confirmed coordinates/ambiguous rooms, live project separation, and the later backup/summary jobs still require their agreed setup and checks. The test database must not be presented as live campus stock. No Cloudflare deployment or main-branch merge is performed by this patch.

The browser cooldown stores only the last submit time for a station, without a device identifier. It is best effort per browser; the database's hourly location cap is enforced independently.
