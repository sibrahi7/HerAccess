# Weekly summary email

The application job sends one weekly summary on **Monday at 9:00 a.m.
America/Detroit**, including daylight-saving changes. Test messages are labelled
`[TEST]` and use a recipient configured in server settings. Switching to the WRC
inbox later requires a verified sender domain and confirmed WRC recipient/reply-to.

**Current development status (December 29):** the database migrations and
`weekly-summary` function are installed in `heraccess-dev`. Do not reapply their
SQL manually. Both Vault entries are configured, and the function's configuration
check passes. After replacing the Resend key, the test returned HTTP 200 with an
accepted provider receipt, which was saved in the delivery log. Salma confirmed
the Gmail message arrived and supplied a phone screenshot of the received email.
The live status check reports `scheduledEnabled: true`, and the
`heraccess-weekly-summary` cron job is installed and active. Its first scheduled
delivery is Monday, January 4, 2027, at 9:00 a.m. America/Detroit. The natural
scheduled run has not happened yet; the real inbox check used test mode.
The dashboard link still uses a development localhost URL; update it to the public
HTTPS staff URL when the website is deployed.

## Implementation and verification

- `weekly-summary` is an Edge Function with gateway JWT verification plus a check
  for the service-role credential. Alternate signed service JWTs are verified by
  the Data API through a service-only identity RPC; their claimed role is never
  trusted without verification. Public keys and human staff sessions cannot send
  summaries. A request cannot override the recipient or message.
- Two service-only RPCs prepare a frozen summary and record the provider receipt.
  Their raw delivery table is private and denies direct client access.
- A short-lived claim prevents overlapping senders. A saved provider receipt
  prevents a successful summary being sent again, and the Resend request uses an
  idempotency key when an interrupted request needs a retry.
- The summary excludes student notes, staff names/emails and personal identifiers.
  Refills and unresolved repairs remain independent in its station statuses.
- The job's PostgreSQL integration checks run in a rollback and send no emails.
  All 18 database checks and 32 runtime tests passed. Runtime tests cover scheduling,
  recipient protection, escaping, credential verification and provider errors.
- An authenticated failed request reports its stage, provider HTTP status and
  recognized error codes/reasons. Raw provider responses and credentials are never
  returned or logged.

**Readiness is separate from delivery:** passing these tests does not prove inbox
delivery. Confirm a real test email before enabling the recurring schedule.

## 1. Prepare the development sender

Create a Free Resend account using the same inbox that will receive the test.
The sender `HerAccess Test <onboarding@resend.dev>` can send to the account owner's
own address before a custom domain is verified. Use the Resend dashboard to create
an API key with **Sending access**. Keep it out of chat, Git and frontend settings.

## 2. Deploy the development job

Apply the checked-in migrations, including `weekly_summary_job`,
`register_pg_net_in_extensions` and `verify_weekly_job_credentials`, to a new
development project. They create the data requests, private delivery log,
invocation helper and service-only identity check; they do not activate a schedule.
They leave the existing Auth SMTP sender and sign-in flow alone.

Deploy `supabase/functions/weekly-summary/index.ts` as **weekly-summary**, including
`core.ts`, with **Verify JWT enabled**. This version uses the validated caller's
legacy service-role JWT for internal calls. Keep this credential server-side.

## 3. Set Edge Function secrets

Use Supabase Dashboard → Edge Functions → Secrets. These are server settings, never
`VITE_` variables. Do not put real secrets in the example file.

| Name                       | Development value                        |
| -------------------------- | ---------------------------------------- |
| `RESEND_API_KEY`           | Sending-only key created in Resend       |
| `WEEKLY_EMAIL_FROM`        | `HerAccess Test <onboarding@resend.dev>` |
| `WEEKLY_EMAIL_TO`          | Your Resend account's own email address  |
| `WEEKLY_EMAIL_REPLY_TO`    | Your test inbox                          |
| `STAFF_DASHBOARD_URL`      | Your current local URL plus `/staff`     |
| `WEEKLY_EMAIL_ENVIRONMENT` | `development`                            |
| `WEEKLY_EMAIL_ENABLED`     | `false` until the real test arrives      |

Supabase supplies `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to the hosted
function. Do not copy the service-role credential into the frontend.

## 4. Add the two private Vault settings

In this same project's Supabase Vault, create:

| Secret name                         | Value                                      |
| ----------------------------------- | ------------------------------------------ |
| `heraccess_weekly_project_url`      | The development project URL                |
| `heraccess_weekly_service_role_key` | This project's **legacy service_role** JWT |

Copy the legacy service-role value directly from the project's API-key settings
into Vault. Never paste it in chat or commit it. The scheduled command refers to
the Vault names and contains no key value.

## 5. Send one test

Run the following in the development SQL Editor, or ask the connected assistant
to run it once after the secrets are saved:

```sql
select private.invoke_weekly_summary('status');
```

This returns a request ID. Its HTTP response should report `configured: true`,
the intended `recipient`, `environment: development` and `scheduledEnabled: false`.
Then run:

```sql
select private.invoke_weekly_summary('test');
```

Use the returned ID when inspecting the response:

```sql
select status_code, content, timed_out, error_msg
from net._http_response
where id = YOUR_REQUEST_ID;
```

The function returns `status: accepted` only after Resend accepts the message and
the database saves its receipt. Check the recipient inbox and spam folder to
confirm delivery. A second test in the same minute may return `sent` instead of
sending a duplicate.

If the response reports `stage: provider`, `providerStatus: 401` and
`providerReason: invalid_api_key`, create a new key at
[Resend API Keys](https://resend.com/api-keys) with sending permission and replace
only `RESEND_API_KEY` in Edge Function Secrets. Paste the actual key with no quotes,
then save and retry. This does not require changing the Vault service-role key.

## 6. Enable the weekly schedule

After the message arrives, set `WEEKLY_EMAIL_ENABLED=true` in Edge Function
Secrets. Run `supabase/setup_weekly_schedule.sql` in the development SQL Editor.
The database checks the Detroit day/hour before making an HTTP call. The function
checks the same window and records which week's email it has already sent.

Check the installed schedule:

```sql
select jobname, schedule, active
from cron.job
where jobname='heraccess-weekly-summary';
```

To stop the schedule:

```sql
select cron.unschedule('heraccess-weekly-summary');
```

The Supabase project must be running for its database scheduler to run. Ify owns
the subscription/project-availability setup; this guide does not change billing.

## 7. Connect WRC later

After WRC confirms its inbox and a sender domain is verified, change the server
sender, recipient, reply-to and dashboard URL. Set environment to `production`,
use the permanent HTTPS staff URL, and repeat the test. Production weekly sends
require HTTPS and a reply-to inbox. The student/staff pages need no recipient edit.

References: [Resend sending](https://resend.com/docs/api-reference/emails/send-email),
[Resend testing restrictions](https://resend.com/docs/api-reference/errors),
[Supabase scheduled functions](https://supabase.com/docs/guides/functions/schedule-functions).
