# Next session: deployment and remaining checks

Salma plans to save this work to a development Git branch and handle website
deployment in the next session. Ify owns the Supabase subscription and
project-availability setup. Production deployment and billing changes are separate
from the weekly-email setup.

The GitHub connection rejected a Git-data write with **Resource not accessible by
integration**. Today's verified update must be pushed using an authenticated Git
connection or Salma's Mac. The existing working branch is `feature/connected-build`
and its pull request is #11. A failed API attempt is not a successful push.

## Confirmed today

- Student Empty/Low/technical reports reach the staff dashboard.
- A staff restock updates the student page; technical issues are resolved separately.
- The nonempty activity response preserves nullable location fields.
- Automated access/role checks passed; real Gmail Staff sign-in and immediate
  access removal were also verified in Salma's browser.
- Location links select the intended station in development.
- The weekly summary implementation passed 18 database checks and 32 runtime tests.
  Its saved settings pass configuration checks. Resend accepted the real test,
  the delivery log saved its receipt, and Salma confirmed Gmail inbox arrival with
  a phone screenshot. The live weekly flag is enabled and the cron job is active
  for Monday at 9:00 a.m. America/Detroit, starting January 4, 2027. Verify that
  first natural scheduled delivery after it runs.

## Remaining work

| Work                                                    | Owner / next action                                                                     |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Supabase subscription and project availability          | Ify                                                                                     |
| Publish the website/test site and verify its public URL | Salma, next deployment session                                                          |
| Backups, exports, a restore drill and monitoring        | Remaining reliability work                                                              |
| Review any remaining GitHub checks                      | Review before merging/releasing                                                         |
| Phone layouts and accessibility                         | Final testing                                                                           |
| Multiple simultaneous users and failed requests         | Final testing                                                                           |
| QR codes                                                | Generate using the final public URL; scan with a phone and verify the selected location |
| Location descriptions and coordinates                   | Confirm with WRC; test nearby alternatives                                              |
| WRC weekly-summary inbox, reply-to and sender domain    | Confirm after Salma meets the WRC head                                                  |

The weekly email's dashboard link currently uses localhost. Replace it with the
public HTTPS staff URL during website deployment, then verify the link on a phone.

A development `localhost` link is not a usable printed campus QR destination.
Successful location preselection is not a claim that the final QR labels have
been physically scanned and verified.
