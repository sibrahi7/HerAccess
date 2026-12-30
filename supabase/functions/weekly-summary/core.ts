import { timingSafeEqual } from 'node:crypto';

export type MailConfig = Readonly<{
  serviceRoleKey: string;
  supabaseUrl: string;
  resendApiKey: string;
  from: string;
  to: string;
  replyTo: string;
  dashboardUrl: string;
  scheduledEnabled: boolean;
  environment: 'development' | 'production';
}>;
type Station = Readonly<{
  label: string;
  floor: string | null;
  stockStatus: 'EMPTY' | 'LOW' | 'AVAILABLE' | 'UNKNOWN';
  reportsSinceRestock: number;
  hasOpenIssue: boolean;
}>;
type Totals = Readonly<{
  reports: number;
  restocks: number;
  repairs: number;
  attention: number;
  empty: number;
  low: number;
  issues: number;
}>;
export type Snapshot = Readonly<{
  periodStart: string;
  periodEnd: string;
  totals: Totals;
  stations: readonly Station[];
}>;
type Dependencies = Readonly<{ fetch: typeof fetch; now: () => Date }>;
const ZONE = 'America/Detroit';
const mailbox = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
const dateFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: ZONE,
  year: 'numeric',
  month: 'short',
  day: 'numeric',
});

function localParts(date: Date) {
  return Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: ZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      weekday: 'short',
      hour: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  );
}
export function weeklyPeriodEnd(now: Date): string | null {
  const parts = localParts(now);
  if (parts.weekday !== 'Mon' || parts.hour !== '09') return null;
  // At 9 AM the Detroit date is the same UTC date in both EST and EDT.
  // Preserve the observed UTC hour; never hardcode a UTC cron offset.
  const end = new Date(now);
  end.setUTCMinutes(0, 0, 0);
  return end.toISOString();
}
function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('Invalid job response');
  return value as Record<string, unknown>;
}
function text(value: unknown): string {
  if (typeof value !== 'string') throw new Error('Invalid job response');
  return value;
}
function count(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0)
    throw new Error('Invalid job response');
  return value;
}
function timestamp(value: unknown): string {
  const result = text(value);
  if (!Number.isFinite(Date.parse(result))) throw new Error('Invalid job response');
  return result;
}
export function parseSnapshot(value: unknown): Snapshot {
  const data = record(value);
  const totals = record(data.totals);
  if (!Array.isArray(data.stations)) throw new Error('Invalid job response');
  const stations: Station[] = data.stations.map((item: unknown) => {
    const station = record(item);
    const status = station.stockStatus;
    if (
      (status !== 'EMPTY' && status !== 'LOW' && status !== 'AVAILABLE' && status !== 'UNKNOWN') ||
      typeof station.hasOpenIssue !== 'boolean'
    )
      throw new Error('Invalid job response');
    return {
      label: text(station.label),
      floor: station.floor === null ? null : text(station.floor),
      stockStatus: status,
      reportsSinceRestock: count(station.reportsSinceRestock),
      hasOpenIssue: station.hasOpenIssue,
    };
  });
  return {
    periodStart: timestamp(data.periodStart),
    periodEnd: timestamp(data.periodEnd),
    totals: {
      reports: count(totals.reports),
      restocks: count(totals.restocks),
      repairs: count(totals.repairs),
      attention: count(totals.attention),
      empty: count(totals.empty),
      low: count(totals.low),
      issues: count(totals.issues),
    },
    stations,
  };
}
function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return entities[character] ?? '';
  });
}
function stationStatus(station: Station): string {
  const stock =
    station.stockStatus === 'EMPTY'
      ? 'Reported empty'
      : station.stockStatus === 'LOW'
        ? 'Reported running low'
        : station.stockStatus === 'AVAILABLE'
          ? 'Staff restock recorded'
          : 'No stock report data';
  return stock + (station.hasOpenIssue ? '; technical issue open' : '');
}
export function renderSummary(snapshot: Snapshot, dashboardUrl: string, test: boolean) {
  const dates = `${dateFormatter.format(new Date(snapshot.periodStart))} – ${dateFormatter.format(new Date(snapshot.periodEnd))}`;
  const { totals } = snapshot;
  const heading = `${String(totals.attention)} ${totals.attention === 1 ? 'station needs' : 'stations need'} attention`;
  const subject = `${test ? '[TEST] ' : ''}HerAccess: ${heading} (${dates})`;
  const lines = snapshot.stations.map(
    (station) =>
      `${station.label}: ${stationStatus(station)}; ${String(station.reportsSinceRestock)} reports since restock.`,
  );
  const rows = snapshot.stations
    .map(
      (station) =>
        `<tr><td style="padding:12px;border-top:1px solid #e3e8e5">${escapeHtml(station.label)}</td><td style="padding:12px;border-top:1px solid #e3e8e5">${escapeHtml(stationStatus(station))}</td><td style="padding:12px;border-top:1px solid #e3e8e5">${String(station.reportsSinceRestock)}</td></tr>`,
    )
    .join('');
  const note =
    'Reported conditions are not guaranteed current stock. Repairs and refills are tracked separately.';
  const activity = `${String(totals.reports)} student reports · ${String(totals.restocks)} staff restocks · ${String(totals.repairs)} issues resolved`;
  const statuses = `${String(totals.empty)} reported empty · ${String(totals.low)} running low · ${String(totals.issues)} open technical issues`;
  return {
    subject,
    text: [
      test
        ? 'TEST EMAIL — development data; not a campus stock announcement.'
        : 'HerAccess weekly station summary',
      dates,
      heading,
      statuses,
      activity,
      note,
      ...lines,
      ...(snapshot.stations.length === 0
        ? ['No outstanding refill or repair reports at the cutoff.']
        : []),
      `Open staff dashboard: ${dashboardUrl}`,
      'Times and weekly schedule use America/Detroit.',
    ].join('\n\n'),
    html: `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>HerAccess weekly summary</title></head><body style="margin:0;background:#eef1ef;color:#17201b;font-family:Arial,sans-serif"><main style="max-width:720px;margin:24px auto;padding:28px;background:#fff;border:1px solid #d5dbd7;border-radius:12px">${test ? '<p style="font-weight:bold;color:#a1260d">TEST EMAIL — development data; not a campus stock announcement.</p>' : ''}<p style="color:#2c6b36;font-weight:bold">HerAccess · Weekly station summary</p><h1>${escapeHtml(heading)}</h1><p>${escapeHtml(dates)} · America/Detroit</p><p>${escapeHtml(statuses)}</p><p>${escapeHtml(activity)}</p><p>${escapeHtml(note)}</p>${rows ? `<table style="width:100%;border-collapse:collapse;text-align:left"><thead><tr><th scope="col" style="padding:12px;background:#eef1ef">Station</th><th scope="col" style="padding:12px;background:#eef1ef">Status</th><th scope="col" style="padding:12px;background:#eef1ef">Reports since restock</th></tr></thead><tbody>${rows}</tbody></table>` : '<p>No outstanding refill or repair reports at the cutoff.</p>'}<p><a href="${escapeHtml(dashboardUrl)}" style="color:#2c6b36">Open staff dashboard</a></p></main></body></html>`,
  };
}
function json(data: Record<string, unknown>, status = 200): Response {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}
async function authorized(
  request: Request,
  config: MailConfig,
  transport: typeof fetch,
): Promise<string | null> {
  const authorization = request.headers.get('Authorization') ?? '';
  if (!authorization.startsWith('Bearer ')) return null;
  const credential = authorization.slice(7);
  const encoder = new TextEncoder();
  const supplied = encoder.encode(credential);
  const expected = encoder.encode(config.serviceRoleKey);
  if (
    config.serviceRoleKey &&
    supplied.length === expected.length &&
    timingSafeEqual(supplied, expected)
  )
    return credential;
  // A valid service JWT can differ from the runtime's canonical key. Ask the
  // Data API to authenticate it and enforce a service-role-only EXECUTE grant.
  // Never authorize from decoded, unverified JWT claims or user metadata.
  if (!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(credential)) return null;
  if (!config.supabaseUrl.startsWith('https://')) return null;
  try {
    const response = await transport(
      `${config.supabaseUrl}/rest/v1/rpc/weekly_summary_job_identity`,
      {
        method: 'POST',
        headers: {
          apikey: credential,
          Authorization: authorization,
          'Content-Type': 'application/json',
        },
        body: '{}',
        signal: AbortSignal.timeout(15000),
      },
    );
    return response.ok && (await response.json()) === true ? credential : null;
  } catch {
    return null;
  }
}
function missingConfig(config: MailConfig): string[] {
  const sender = config.from.match(/<([^<>]+)>$/)?.[1] ?? config.from;
  const missing: string[] = [];
  if (!config.supabaseUrl.startsWith('https://')) missing.push('SUPABASE_URL');
  if (!config.resendApiKey) missing.push('RESEND_API_KEY');
  if (!mailbox.test(sender)) missing.push('WEEKLY_EMAIL_FROM');
  if (!mailbox.test(config.to)) missing.push('WEEKLY_EMAIL_TO');
  if (config.replyTo && !mailbox.test(config.replyTo)) missing.push('WEEKLY_EMAIL_REPLY_TO');
  try {
    const url = new URL(config.dashboardUrl);
    if (
      url.protocol !== 'https:' &&
      !(url.protocol === 'http:' && (url.hostname === 'localhost' || url.hostname === '127.0.0.1'))
    )
      missing.push('STAFF_DASHBOARD_URL');
  } catch {
    missing.push('STAFF_DASHBOARD_URL');
  }
  return missing;
}
async function providerFailure(response: Response): Promise<Record<string, string | number>> {
  const details: Record<string, string | number> = { providerStatus: response.status };
  try {
    const body = record(await response.json());
    const knownCodes = [
      'validation_error',
      'missing_api_key',
      'restricted_api_key',
      'suspended_api_key',
      'invalid_permission',
      'daily_quota_exceeded',
      'monthly_quota_exceeded',
      'rate_limit_exceeded',
      'concurrent_idempotent_requests',
      'invalid_idempotent_request',
      'application_error',
      'service_unavailable',
    ];
    if (typeof body.name === 'string' && knownCodes.includes(body.name))
      details.providerCode = body.name;
    if (typeof body.message === 'string') {
      if (body.message === 'API key is invalid') details.providerReason = 'invalid_api_key';
      else if (
        body.message.startsWith('You can only send testing emails to your own email address')
      )
        details.providerReason = 'test_recipient_restricted';
      else if (body.message.includes('domain is not verified'))
        details.providerReason = 'sender_domain_unverified';
    }
  } catch {
    // Return only the HTTP status when the provider response is not valid JSON.
  }
  return details;
}
export function createWeeklySummaryHandler(config: MailConfig, dependencies: Dependencies) {
  return async (request: Request): Promise<Response> => {
    const serviceKey = await authorized(request, config, dependencies.fetch);
    if (!serviceKey) return json({ error: 'Unauthorized' }, 401);
    if (request.method !== 'POST') return json({ error: 'Use POST' }, 405);
    let mode: 'weekly' | 'test' | 'status';
    try {
      const body = record(await request.json());
      if (Object.keys(body).some((key) => key !== 'mode'))
        return json({ error: 'Only mode may be supplied' }, 400);
      const value = body.mode ?? 'weekly';
      if (value !== 'weekly' && value !== 'test' && value !== 'status')
        return json({ error: 'Invalid mode' }, 400);
      mode = value;
    } catch {
      return json({ error: 'Use a JSON object with a valid mode' }, 400);
    }
    const missing = missingConfig(config);
    if (mode === 'status')
      return json({
        configured: missing.length === 0,
        missing,
        scheduledEnabled: config.scheduledEnabled,
        recipient: config.to,
        environment: config.environment,
      });
    if (mode === 'weekly' && !config.scheduledEnabled) return json({ status: 'disabled' });
    const now = dependencies.now();
    const periodEnd =
      mode === 'weekly'
        ? weeklyPeriodEnd(now)
        : new Date(Math.floor(now.getTime() / 60000) * 60000).toISOString();
    if (periodEnd === null) return json({ status: 'not_due' });
    if (missing.length) return json({ status: 'not_configured', missing }, 503);
    if (
      mode === 'weekly' &&
      config.environment === 'production' &&
      (!config.dashboardUrl.startsWith('https://') || !config.replyTo)
    )
      return json(
        { error: 'Scheduled delivery requires an HTTPS dashboard and a reply-to inbox' },
        503,
      );

    const rpc = async (name: string, body: Record<string, unknown>): Promise<unknown> => {
      const response = await dependencies.fetch(`${config.supabaseUrl}/rest/v1/rpc/${name}`, {
        method: 'POST',
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) throw new Error('Database job request failed');
      return response.json() as Promise<unknown>;
    };
    let claim: Readonly<{ id: string; token: string }> | null = null;
    let providerAccepted = false;
    let stage: 'prepare' | 'render' | 'provider' | 'receipt' = 'prepare';
    let failure: Record<string, string | number> = {};
    try {
      const prepared = record(
        await rpc('get_weekly_summary_data', { p_period_end: periodEnd, p_mode: mode }),
      );
      if (prepared.status === 'sent' || prepared.status === 'busy')
        return json({ status: prepared.status });
      if (prepared.status !== 'ready') throw new Error('Invalid job response');
      claim = { id: text(prepared.deliveryId), token: text(prepared.leaseToken) };
      stage = 'render';
      const snapshot = parseSnapshot(prepared.snapshot);
      const message = renderSummary(
        snapshot,
        config.dashboardUrl,
        mode === 'test' || config.environment === 'development',
      );
      stage = 'provider';
      const response = await dependencies.fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.resendApiKey}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': `heraccess-${mode}-${claim.id}`,
        },
        body: JSON.stringify({
          from: config.from,
          to: [config.to],
          ...(config.replyTo ? { reply_to: config.replyTo } : {}),
          ...message,
        }),
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) {
        failure = await providerFailure(response);
        throw new Error('Email provider did not accept the message');
      }
      const receipt = record(await response.json());
      const providerId = text(receipt.id);
      if (!providerId || providerId.length > 200) throw new Error('Invalid email receipt');
      providerAccepted = true;
      stage = 'receipt';
      await rpc('record_weekly_summary_delivery', {
        p_delivery_id: claim.id,
        p_lease_token: claim.token,
        p_provider_id: providerId,
      });
      return json({ status: 'accepted', providerId });
    } catch {
      if (claim && !providerAccepted) {
        try {
          await rpc('record_weekly_summary_delivery', {
            p_delivery_id: claim.id,
            p_lease_token: claim.token,
            p_provider_id: null,
          });
        } catch {
          // The claim expires after two minutes. Do not log payloads or secrets.
        }
      }
      return json(
        {
          error: providerAccepted
            ? 'Provider accepted the email; recording its receipt needs a retry'
            : 'The summary could not be sent; check the job configuration and provider dashboard',
          stage,
          ...failure,
        },
        502,
      );
    }
  };
}
