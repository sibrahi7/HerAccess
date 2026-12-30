import type { ActivityKind, StaffOverview, StationFilter } from './staffTypes';

export const STAFF_NOTE_LIMIT = 500;

// Display filtering only. Stock status and totals come from the database.
export function filterStations(overview: StaffOverview, buildingId: string, filter: StationFilter) {
  return overview.stations.filter((station) => {
    if (buildingId !== 'all' && station.location.buildingId !== buildingId) return false;
    if (filter === 'all') return true;
    if (filter === 'attention')
      return (
        station.stockStatus === 'EMPTY' ||
        station.stockStatus === 'LOW' ||
        station.openIssue !== null
      );
    if (filter === 'ISSUE') return station.openIssue !== null;
    return station.stockStatus === filter;
  });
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
