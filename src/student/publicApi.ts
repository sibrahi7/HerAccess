import type { ProjectConfig } from '../shared/projectConfig';
import { parsePublicStatuses, parseReportResult } from '../shared/rpcContracts';
import type { ReportPreview } from './reportDraft';

export function publicApi(config: ProjectConfig, request: typeof fetch = fetch) {
  async function rpc(name: 'get_location_statuses' | 'submit_report', body: unknown) {
    const response = await request(`${config.url}/rest/v1/rpc/${name}`, {
      method: 'POST',
      headers: { apikey: config.publishableKey, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      if (response.status === 429)
        throw new Error('Too many reports for this location. Please try again later.');
      throw new Error('We could not confirm the database request. Please try again.');
    }
    const value: unknown = await response.json();
    return value;
  }
  return {
    async statuses() {
      return parsePublicStatuses(await rpc('get_location_statuses', {}));
    },
    async submit(report: ReportPreview, trap: string) {
      return parseReportResult(
        await rpc('submit_report', {
          p_location_id: report.locationId,
          p_level: report.kind,
          p_note: report.note ?? '',
          p_trap: trap,
        }),
      );
    },
  };
}
export type PublicApi = ReturnType<typeof publicApi>;

const COOLDOWN = 10 * 60 * 1000;
export function cooldownRemaining(
  locationId: string,
  now: number,
  storage: Pick<Storage, 'getItem'>,
) {
  try {
    const last = Number(storage.getItem(`ctc-report-time:${locationId}`));
    if (!Number.isFinite(last) || last <= 0 || last > now) return 0;
    return Math.max(0, COOLDOWN - (now - last));
  } catch {
    return 0;
  }
}
export function rememberReport(locationId: string, now: number, storage: Pick<Storage, 'setItem'>) {
  try {
    storage.setItem(`ctc-report-time:${locationId}`, String(now));
  } catch {
    /* Storage is optional; the database still enforces its hourly cap. */
  }
}

export function restockWording(at: string | null, now: string) {
  if (!at) return 'No restock recorded yet';
  const date = new Date(at);
  const current = new Date(now);
  if (!Number.isFinite(date.getTime()) || !Number.isFinite(current.getTime()))
    return 'Restock time unavailable';
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Detroit',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  });
  function day(value: Date) {
    const parts = formatter.formatToParts(value);
    const part = (kind: string) => Number(parts.find((item) => item.type === kind)?.value);
    return Date.UTC(part('year'), part('month') - 1, part('day'));
  }
  const days = Math.max(0, Math.round((day(current) - day(date)) / (24 * 60 * 60 * 1000)));
  const phrase =
    days === 0
      ? 'today'
      : days === 1
        ? 'yesterday'
        : days <= 7
          ? 'this week'
          : days <= 30
            ? 'this month'
            : 'over a month ago';
  return `Restocked ${phrase} · confirmed by WRC staff`;
}
