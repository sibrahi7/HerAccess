# HerAccess access verification

Verified against the populated **heraccess-dev** database on December 27, 2026
(America/Detroit). This is development verification, not a live-site launch.

## Completed

- **32 database checks passed.** The public and authenticated roles were exercised
  using temporary fixtures inside a rolled-back transaction.
- **29 existing screen tests passed** across the staff access and dashboard
  interaction suites.
- A separate database check confirmed that no temporary approved accounts, Auth
  accounts, buildings or locations remained afterward.

The checks confirmed:

1. Anonymous users cannot retrieve staff reports, activity or raw records, manage
   staff, or record a restock.
2. Unapproved Auth signup is rejected; missing, unknown and unconfirmed identities
   cannot retrieve staff data.
3. Approved staff can read reports, record restocks and resolve technical issues.
4. Staff cannot list, add, remove or promote accounts, including when editable user
   metadata claims an admin role.
5. Admins can approve a normalized email address and promote or demote a test
   account; permission changes take effect on the next database request.
6. Removed staff cannot retrieve reports or activity, record a restock, or request
   a new sign-in token using the existing identity.
7. Restoring a removed account restores its staff access. Changes are audited.
8. A staff restock preserves an unresolved technical issue; the separate repair
   action closes it.

## Repeating the checks

Run `supabase/tests/access_permissions.sql` as the development database owner. The
script uses randomized `example.invalid` accounts and a clearly labelled temporary
test station. It rolls back all fixtures and does not call an email service.

The browser-side component tests are:

```bash
npm test -- --run src/staff/WrcStaffAccess.interaction.test.tsx src/staff/StaffPage.interaction.test.tsx
```

## Manual browser checks completed by Salma

1. Her unapproved personal Gmail was rejected. Supabase Auth logs confirmed
   `Only approved staff can sign in` rather than an SMTP-delivery failure.
2. After approval with the **Staff** role, an actual Gmail email code allowed
   sign-in and the dashboard did not show **Manage staff access**.
3. Access was removed while that Gmail session still existed. Reloading its
   dashboard showed **Staff access is unavailable** and required an approved email.

The test Gmail account is now inactive. The existing administrator accounts remain
available. Salma also verified admin sign-in and the report/restock/repair cycle.

## Email status

The weekly-summary job is documented in `docs/weekly-email-setup.md`.
Actual report summary sending and its recurring schedule are **not yet enabled**.
The eventual WRC recipient will be confirmed after Salma speaks with the WRC head.
No report or invitation email was sent by these access checks.
