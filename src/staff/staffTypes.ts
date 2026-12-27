import type { ReportableLocation } from '../student/locations';

export type StockStatus = 'EMPTY' | 'LOW' | 'AVAILABLE' | 'UNKNOWN';
export type StaffActionKind = 'RESTOCK' | 'RESOLVE_ISSUE';
export type ActivityKind = 'REPORT_EMPTY' | 'REPORT_LOW' | 'REPORT_ISSUE' | StaffActionKind;
export type StaffActivity = Readonly<{
  id: string;
  locationId: string;
  kind: ActivityKind;
  at: string;
  actor: string;
  note?: string;
}>;
export type StaffConfirmation = Readonly<{ at: string; actor: string; note?: string }>;
export type OpenIssue = Readonly<{ at: string; note: string }>;
export type StaffStation = Readonly<{
  location: ReportableLocation;
  stockStatus: StockStatus;
  reportsSinceRestock: number;
  latestReportAt: string | null;
  lastRestock: StaffConfirmation | null;
  openIssue: OpenIssue | null;
  history: readonly StaffActivity[];
}>;
export type StaffUser = Readonly<{ id: string; email: string; role: 'admin' | 'staff' }>;
export type StaffSummary = Readonly<{
  attention: number;
  empty: number;
  low: number;
  issues: number;
  restocked: number;
}>;
// A live service returns database-computed statuses and summary counts.
export type StaffOverview = Readonly<{
  stations: readonly StaffStation[];
  asOf: string;
  currentUser?: StaffUser;
  summary?: StaffSummary;
}>;
export type StaffActionInput = Readonly<{
  locationId: string;
  kind: StaffActionKind;
  note: string;
}>;
export type StationFilter = 'all' | 'attention' | StockStatus | 'ISSUE';

export const STATUS_FILTERS: readonly Readonly<{ value: StationFilter; label: string }>[] = [
  { value: 'attention', label: 'Needs attention' },
  { value: 'EMPTY', label: 'Reported empty' },
  { value: 'LOW', label: 'Reported running low' },
  { value: 'ISSUE', label: 'Technical issue' },
  { value: 'AVAILABLE', label: 'Products available' },
  { value: 'UNKNOWN', label: 'No report data' },
  { value: 'all', label: 'All stations' },
];

export function isStationFilter(value: string): value is StationFilter {
  return STATUS_FILTERS.some((filter) => filter.value === value);
}
