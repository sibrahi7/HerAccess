import { REPORT_LOCATIONS } from '../student/locations';
import type {
  ActivityKind,
  StaffActionInput,
  StaffActivity,
  StaffOverview,
  StaffStation,
  StationFilter,
} from './staffTypes';

export const DEMO_STAFF_ACTOR = 'Demo staff member';
export const STAFF_NOTE_LIMIT = 500;
const HOUR_MS = 60 * 60 * 1000;

// DEMO ONLY: these are precomputed sample snapshots, not real student reports.
// Production stock/issue status must be calculated by database requests.
export function createDemoOverview(referenceAt: string): StaffOverview {
  const reference = Date.parse(referenceAt);
  if (!Number.isFinite(reference)) throw new Error('The demo reference time is invalid.');
  const ago = (hours: number) => new Date(reference - hours * HOUR_MS).toISOString();
  const stations: StaffStation[] = REPORT_LOCATIONS.map((location) => ({
    location,
    stockStatus: 'UNKNOWN',
    reportsSinceRestock: 0,
    latestReportAt: null,
    lastRestock: null,
    openIssue: null,
    history: [],
  }));
  function event(
    locationId: string,
    kind: ActivityKind,
    hours: number,
    note?: string,
  ): StaffActivity {
    return {
      id: `sample-${locationId}-${kind}-${String(hours)}`,
      locationId,
      kind,
      at: ago(hours),
      actor: kind.startsWith('REPORT_') ? 'Anonymous student (sample)' : DEMO_STAFF_ACTOR,
      ...(note ? { note } : {}),
    };
  }
  function place(
    locationId: string,
    snapshot: Omit<StaffStation, 'location' | 'history'>,
    history: readonly StaffActivity[],
  ) {
    const index = stations.findIndex((station) => station.location.id === locationId);
    const current = stations[index];
    if (!current) throw new Error('A sample location is missing from the directory.');
    stations[index] = { location: current.location, ...snapshot, history };
  }
  const restock = (hours: number) => ({ at: ago(hours), actor: DEMO_STAFF_ACTOR });

  const downing = 'ctc-downing-f1-gn';
  place(
    downing,
    {
      stockStatus: 'EMPTY',
      reportsSinceRestock: 3,
      latestReportAt: ago(1),
      lastRestock: restock(360),
      openIssue: null,
    },
    [
      event(downing, 'RESTOCK', 360),
      event(downing, 'REPORT_EMPTY', 60),
      event(downing, 'REPORT_EMPTY', 24),
      event(downing, 'REPORT_EMPTY', 1),
    ],
  );

  const studentFirst = 'ctc-student-center-f1-gn';
  place(
    studentFirst,
    {
      stockStatus: 'LOW',
      reportsSinceRestock: 2,
      latestReportAt: ago(2),
      lastRestock: restock(120),
      openIssue: null,
    },
    [
      event(studentFirst, 'RESTOCK', 120),
      event(studentFirst, 'REPORT_LOW', 12),
      event(studentFirst, 'REPORT_LOW', 2),
    ],
  );

  const halle = 'ctc-halle-ground-womens-g07a';
  const halleNote = 'Sample report: the handle is jammed.';
  place(
    halle,
    {
      stockStatus: 'AVAILABLE',
      reportsSinceRestock: 1,
      latestReportAt: ago(3),
      lastRestock: restock(48),
      openIssue: { at: ago(3), note: halleNote },
    },
    [event(halle, 'RESTOCK', 48), event(halle, 'REPORT_ISSUE', 3, halleNote)],
  );

  const briggs = 'ctc-briggs-main-womens';
  const briggsNote = 'Sample report: the basket holder is damaged.';
  place(
    briggs,
    {
      stockStatus: 'EMPTY',
      reportsSinceRestock: 2,
      latestReportAt: ago(2),
      lastRestock: restock(240),
      openIssue: { at: ago(2), note: briggsNote },
    },
    [
      event(briggs, 'RESTOCK', 240),
      event(briggs, 'REPORT_EMPTY', 4),
      event(briggs, 'REPORT_ISSUE', 2, briggsNote),
    ],
  );

  const marshall = 'ctc-marshall-f2-gn';
  place(
    marshall,
    {
      stockStatus: 'LOW',
      reportsSinceRestock: 1,
      latestReportAt: ago(1),
      lastRestock: restock(168),
      openIssue: null,
    },
    [event(marshall, 'RESTOCK', 168), event(marshall, 'REPORT_LOW', 1)],
  );

  const studentSecond = 'ctc-student-center-f2-gn';
  place(
    studentSecond,
    {
      stockStatus: 'AVAILABLE',
      reportsSinceRestock: 0,
      latestReportAt: ago(49),
      lastRestock: restock(24),
      openIssue: null,
    },
    [event(studentSecond, 'REPORT_EMPTY', 49), event(studentSecond, 'RESTOCK', 24)],
  );

  for (const [id, hours] of [
    ['ctc-strong-gn-132', 22],
    ['ctc-mckenny-f2-service-emu', 144],
  ] as const) {
    place(
      id,
      {
        stockStatus: 'AVAILABLE',
        reportsSinceRestock: 0,
        latestReportAt: null,
        lastRestock: restock(hours),
        openIssue: null,
      },
      [event(id, 'RESTOCK', hours)],
    );
  }
  return { stations, asOf: referenceAt };
}

export function needsAttention(station: StaffStation) {
  return (
    station.stockStatus === 'EMPTY' || station.stockStatus === 'LOW' || station.openIssue !== null
  );
}

export function filterStations(overview: StaffOverview, buildingId: string, filter: StationFilter) {
  return overview.stations.filter((station) => {
    if (buildingId !== 'all' && station.location.buildingId !== buildingId) return false;
    if (filter === 'all') return true;
    if (filter === 'attention') return needsAttention(station);
    if (filter === 'ISSUE') return station.openIssue !== null;
    return station.stockStatus === filter;
  });
}

export function recentActivity(overview: StaffOverview, buildingId = 'all') {
  return overview.stations
    .filter((station) => buildingId === 'all' || station.location.buildingId === buildingId)
    .flatMap((station) =>
      station.history.map((event) => ({ ...event, location: station.location })),
    )
    .sort(
      (first, second) =>
        Date.parse(second.at) - Date.parse(first.at) || first.id.localeCompare(second.id),
    );
}

export function summarizeOverview(overview: StaffOverview) {
  const since = Date.parse(overview.asOf) - 168 * HOUR_MS;
  const until = Date.parse(overview.asOf);
  const restocked = new Set(
    recentActivity(overview)
      .filter(
        (event) =>
          event.kind === 'RESTOCK' &&
          Date.parse(event.at) >= since &&
          Date.parse(event.at) <= until,
      )
      .map((event) => event.locationId),
  );
  return {
    attention: overview.stations.filter(needsAttention).length,
    empty: overview.stations.filter((station) => station.stockStatus === 'EMPTY').length,
    low: overview.stations.filter((station) => station.stockStatus === 'LOW').length,
    issues: overview.stations.filter((station) => station.openIssue !== null).length,
    restocked: restocked.size,
  };
}

export type DemoActionResult =
  | Readonly<{ ok: true; overview: StaffOverview; message: string }>
  | Readonly<{ ok: false; error: string }>;

// Local demonstration state only. Replace this adapter with authenticated RPC writes before launch.
export function applyDemoAction(
  overview: StaffOverview,
  input: StaffActionInput,
  context: Readonly<{ at: string; id: string }>,
): DemoActionResult {
  const station = overview.stations.find((item) => item.location.id === input.locationId);
  if (!station) return { ok: false, error: 'This station is not in the directory.' };
  if (input.note.length > STAFF_NOTE_LIMIT)
    return { ok: false, error: 'Keep the staff note to 500 characters or fewer.' };
  const actionTime = Date.parse(context.at);
  if (!Number.isFinite(actionTime) || actionTime < Date.parse(overview.asOf)) {
    return {
      ok: false,
      error: 'The demo action needs a current timestamp; backdating is not available.',
    };
  }
  if (!context.id || recentActivity(overview).some((event) => event.id === context.id)) {
    return { ok: false, error: 'This action could not be recorded. Please try again.' };
  }
  if (input.kind === 'RESOLVE_ISSUE' && !station.openIssue) {
    return { ok: false, error: 'There is no open technical issue for this station.' };
  }
  const note = input.note.trim();
  const event: StaffActivity = {
    id: context.id,
    locationId: input.locationId,
    kind: input.kind,
    at: context.at,
    actor: DEMO_STAFF_ACTOR,
    ...(note ? { note } : {}),
  };
  const updated: StaffStation =
    input.kind === 'RESTOCK'
      ? {
          ...station,
          stockStatus: 'AVAILABLE',
          reportsSinceRestock: 0,
          lastRestock: { at: context.at, actor: DEMO_STAFF_ACTOR, ...(note ? { note } : {}) },
          history: [...station.history, event],
        }
      : { ...station, openIssue: null, history: [...station.history, event] };
  const action = input.kind === 'RESTOCK' ? 'restock' : 'issue resolution';
  return {
    ok: true,
    overview: {
      stations: overview.stations.map((item) =>
        item.location.id === input.locationId ? updated : item,
      ),
      asOf: context.at,
    },
    message: `Demo ${action} recorded for ${station.location.label}. Nothing was saved or sent.`,
  };
}

export function activityDescription(kind: ActivityKind) {
  const labels: Record<ActivityKind, string> = {
    REPORT_EMPTY: 'Reported empty',
    REPORT_LOW: 'Reported running low',
    REPORT_ISSUE: 'Reported a technical issue',
    RESTOCK: 'Marked restocked',
    RESOLVE_ISSUE: 'Marked issue resolved',
  };
  return labels[kind];
}

export function formatStaffTime(value: string | null) {
  if (!value) return 'No record';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return 'Time unavailable';
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Detroit',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    timeZoneName: 'short',
  }).format(date);
}
