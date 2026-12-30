import type { ReportableLocation } from '../student/locations';
import type {
  ActivityKind,
  StaffActivity,
  StaffOverview,
  StaffStation,
  StockStatus,
  StaffUser,
  StaffSummary,
} from '../staff/staffTypes';

export type { StaffUser, StaffSummary } from '../staff/staffTypes';
export type DatabaseOverview = StaffOverview &
  Readonly<{ currentUser: StaffUser; summary: StaffSummary }>;
export type FeedItem = StaffActivity & Readonly<{ location: ReportableLocation }>;
export type ApprovedStaff = Readonly<{
  email: string;
  role: 'admin' | 'staff';
  active: boolean;
  permanent: boolean;
}>;
export type PublicStatus = ReportableLocation &
  Readonly<{
    stockStatus: StockStatus;
    lastRestockedAt: string | null;
    hasOpenIssue: boolean;
    nearestLocation: Readonly<{ id: string; label: string }> | null;
  }>;
const UNEXPECTED = 'The database returned an unexpected response. Please reload and try again.';
function invalid(): never {
  throw new Error(UNEXPECTED);
}
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return invalid();
  return value as Record<string, unknown>;
}
function text(value: unknown): string {
  return typeof value === 'string' ? value : invalid();
}
function flag(value: unknown): boolean {
  return typeof value === 'boolean' ? value : invalid();
}
function number(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : invalid();
}
function count(value: unknown): number {
  const n = number(value);
  return Number.isSafeInteger(n) && n >= 0 ? n : invalid();
}
function timestamp(value: unknown): string {
  const s = text(value);
  return Number.isFinite(Date.parse(s)) ? s : invalid();
}
function nullableTime(value: unknown): string | null {
  return value === null ? null : timestamp(value);
}
function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : invalid();
}
function role(value: unknown): 'admin' | 'staff' {
  return value === 'admin' || value === 'staff' ? value : invalid();
}
function status(value: unknown): StockStatus {
  return value === 'EMPTY' || value === 'LOW' || value === 'AVAILABLE' || value === 'UNKNOWN'
    ? value
    : invalid();
}
function location(value: unknown): ReportableLocation {
  const o = object(value);
  const fixture = o.fixture;
  const region = o.region;
  if (fixture !== 'dispenser' && fixture !== 'basket' && fixture !== 'unspecified')
    return invalid();
  if (
    region !== 'Residence Halls' &&
    region !== 'North Campus' &&
    region !== 'Mid-Campus' &&
    region !== 'South Campus' &&
    region !== 'West Campus'
  )
    return invalid();
  return {
    id: text(o.id),
    buildingId: text(o.buildingId),
    buildingName: text(o.buildingName),
    description: text(o.description),
    label: text(o.label),
    floor: o.floor === null ? null : text(o.floor),
    latitude: o.latitude === null ? null : number(o.latitude),
    longitude: o.longitude === null ? null : number(o.longitude),
    fixture,
    region,
  };
}
function activity(value: unknown): StaffActivity {
  const o = object(value);
  const kind = o.kind;
  const kinds: readonly ActivityKind[] = [
    'REPORT_EMPTY',
    'REPORT_LOW',
    'REPORT_ISSUE',
    'RESTOCK',
    'RESOLVE_ISSUE',
  ];
  if (!kinds.some((item) => item === kind)) return invalid();
  return {
    id: text(o.id),
    locationId: text(o.locationId),
    kind: kind as ActivityKind,
    at: timestamp(o.at),
    actor: text(o.actor),
    ...(o.note === undefined ? {} : { note: text(o.note) }),
  };
}
function station(value: unknown): StaffStation {
  const o = object(value);
  const restock = o.lastRestock === null ? null : object(o.lastRestock);
  const issue = o.openIssue === null ? null : object(o.openIssue);
  return {
    location: location(o.location),
    stockStatus: status(o.stockStatus),
    reportsSinceRestock: count(o.reportsSinceRestock),
    latestReportAt: nullableTime(o.latestReportAt),
    lastRestock:
      restock === null
        ? null
        : {
            at: timestamp(restock.at),
            actor: text(restock.actor),
            ...(restock.note === undefined ? {} : { note: text(restock.note) }),
          },
    openIssue: issue === null ? null : { at: timestamp(issue.at), note: text(issue.note) },
    history: list(o.history).map(activity),
  };
}
export function parseOverview(value: unknown): DatabaseOverview {
  const o = object(value);
  const user = object(o.currentUser);
  const s = object(o.summary);
  return {
    asOf: timestamp(o.asOf),
    stations: list(o.stations).map(station),
    currentUser: { id: text(user.id), email: text(user.email), role: role(user.role) },
    summary: {
      attention: count(s.attention),
      empty: count(s.empty),
      low: count(s.low),
      issues: count(s.issues),
      restocked: count(s.restocked),
    },
  };
}
export function parseActivity(value: unknown): readonly FeedItem[] {
  return list(value).map((item) => ({
    ...activity(item),
    location: location(object(item).location),
  }));
}
export function parseStaffList(value: unknown): readonly ApprovedStaff[] {
  return list(value).map((item) => {
    const o = object(item);
    return {
      email: text(o.email),
      role: role(o.role),
      active: flag(o.active),
      permanent: flag(o.permanent),
    };
  });
}
export function parsePublicStatuses(value: unknown): readonly PublicStatus[] {
  const o = object(value);
  return list(o.locations).map((item) => {
    const s = object(item);
    const nearest = s.nearestLocation === null ? null : object(s.nearestLocation);
    return {
      ...location(item),
      stockStatus: status(s.stockStatus),
      lastRestockedAt: nullableTime(s.lastRestockedAt),
      hasOpenIssue: flag(s.hasOpenIssue),
      nearestLocation:
        nearest === null ? null : { id: text(nearest.id), label: text(nearest.label) },
    };
  });
}
export function parseReportResult(value: unknown): PublicStatus | null {
  const o = object(value);
  if (o.accepted !== true) return invalid();
  return o.location === null
    ? null
    : (parsePublicStatuses({ locations: [o.location] })[0] ?? invalid());
}
