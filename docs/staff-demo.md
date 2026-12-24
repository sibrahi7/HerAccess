# WRC dashboard demo — Step 3

This step is for reviewing the staff screens before connecting a database or setting up WRC access. Open `/staff` on the same local Vite address as the student page.

## What can be reviewed

- The same 59 individually described supply points as the Step 2 student directory, including dispensers and baskets.
- Eight stations with fictional sample activity. The other 51 say **No report data**. These are not real stock readings.
- Building and status filters, totals, exact Detroit timestamps, station history, and recent activity.
- Separate **Mark restocked** and **Mark issue resolved** confirmations, with optional staff notes.
- Fourteen grouped location descriptions that still need individual room details. They are not additional confirmed station counts.

The initial needs-attention view has five sample stations: two empty, two running low, and one stocked station with a technical issue. One empty station also has a technical issue. Summary categories overlap; they must not be added together as unique stations.

## Try the two separate actions

1. Open **Briggs Hall** in the default needs-attention view. Its sample basket is empty and has a damaged holder.
2. Select **Mark restocked**. Check the named location in the dialog, optionally enter a staff note, and confirm.
3. The stock becomes **Products available** and the report count resets. **Technical issue open** stays visible.
4. Select **Mark issue resolved** and confirm. The issue closes and the station leaves the needs-attention view.
5. Switch the status filter to **All stations** to find it again. Open **History** to see the original reports and both separate staff confirmations.

Resolving an issue before restocking leaves an empty or low stock warning in place. Cancel or Escape closes a confirmation without changing the sample state. A fresh page load restores the original sample activity.

## Boundaries of this demo

There is no database, staff authentication, persistent browser storage, email, or scheduled job. All actions remain in this page's memory and disappear on refresh. Nothing is sent to WRC. The student form is still an unsent preview, so its previews do not appear in this staff activity feed. Demo access is not a private staff account.

The demo adapter is `src/staff/demoDashboard.ts`. It provides fictional snapshots and local actions; it must be replaced before live use. Production status calculations and permissions belong in the database. Do not turn these sample transitions into the production browser-side stock algorithm.

After the screens are reviewed, the next stage is the agreed database requests, approved staff access, and real report/restock/issue history. Notification setup follows WRC review; the previously discussed summary schedule remains Monday at 9:00 a.m. America/Detroit, when that job is implemented. No schedule is created by this update.

## Validation

This update adds 35 tests for the staff demo, bringing the project total to 83 tests. Checks cover filters, confirmations and cancellation, separate stock/issue transitions, history preservation, notes displayed as text, empty/error states, Detroit time, page reset, and no network/storage writes during a demo action.

Type checking, lint, formatting, all tests, and the production build pass. The build keeps the staff JavaScript and CSS in separate lazy-loaded assets. The student source, dependencies, database files, and Git settings are unchanged by this patch.
