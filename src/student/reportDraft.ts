import { REPORT_LOCATIONS } from './locations';

export type ReportKind = 'EMPTY' | 'LOW' | 'ISSUE';
export type ReportLocation = Readonly<{ id: string; label: string }>;

export const REPORT_OPTIONS: readonly { kind: ReportKind; label: string; description: string }[] = [
  { kind: 'EMPTY', label: 'Empty', description: 'No products left — needs refill' },
  { kind: 'LOW', label: 'Running low', description: 'Only a few products left' },
  { kind: 'ISSUE', label: 'Needs attention', description: 'Broken, jammed, or faulty' },
];

export const MAX_NOTE_LENGTH = 500;
export type ReportDraft = Readonly<{ locationId: string; kind: ReportKind | ''; note: string }>;
export type ReportErrors = Readonly<{ location?: string; kind?: string; note?: string }>;
export type ReportPreview = Readonly<{
  locationId: string;
  locationLabel: string;
  kind: ReportKind;
  reportLabel: string;
  note?: string;
}>;

export function draftForLocation(locationId = ''): ReportDraft {
  return { locationId, kind: '', note: '' };
}

export function selectReportKind(draft: ReportDraft, kind: ReportKind): ReportDraft {
  return { ...draft, kind, note: kind === 'ISSUE' ? draft.note : '' };
}

export function getQrSelection(
  search: string,
  locations: readonly ReportLocation[] = REPORT_LOCATIONS,
) {
  const requestedIds = new URLSearchParams(search).getAll('location');
  const requestedId = requestedIds.length === 1 ? requestedIds[0] : undefined;
  const location = locations.find((item) => item.id === requestedId);
  return {
    locationId: location?.id ?? '',
    hasUnknownLocation: requestedIds.length > 1 || (Boolean(requestedId) && !location),
  };
}

export function getLocationPath(locationId: string) {
  if (!REPORT_LOCATIONS.some((location) => location.id === locationId)) {
    throw new Error('Choose an individually listed location before creating its QR link.');
  }
  return `/?location=${encodeURIComponent(locationId)}`;
}

export function getLocationUrl(locationId: string, baseUrl: string) {
  const url = new URL(getLocationPath(locationId), baseUrl);
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) {
    throw new Error('Use an ordinary HTTP or HTTPS website address without sign-in credentials.');
  }
  return url.toString();
}

export function prepareReportPreview(
  draft: ReportDraft,
  locations: readonly ReportLocation[] = REPORT_LOCATIONS,
): { ok: true; preview: ReportPreview } | { ok: false; errors: ReportErrors } {
  const location = locations.find((item) => item.id === draft.locationId);
  const option = REPORT_OPTIONS.find((item) => item.kind === draft.kind);
  const errors: { location?: string; kind?: string; note?: string } = {};
  if (!location) errors.location = 'Choose a location from the list.';
  if (!option) errors.kind = 'Choose Empty, Running low, or Needs attention.';
  if (draft.kind === 'ISSUE' && draft.note.length > MAX_NOTE_LENGTH) {
    errors.note = `Keep the problem note to ${String(MAX_NOTE_LENGTH)} characters or fewer.`;
  }
  if (!location || !option || errors.note) return { ok: false, errors };
  const note = draft.note.trim();
  return {
    ok: true,
    preview: {
      locationId: location.id,
      locationLabel: location.label,
      kind: option.kind,
      reportLabel: option.label,
      ...(option.kind === 'ISSUE' && note ? { note } : {}),
    },
  };
}
