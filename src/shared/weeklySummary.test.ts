import { describe, expect, it, vi } from 'vitest';
import {
  createWeeklySummaryHandler,
  parseSnapshot,
  renderSummary,
  weeklyPeriodEnd,
  type MailConfig,
} from '../../supabase/functions/weekly-summary/core';

const snapshot = {
  periodStart: '2026-12-21T14:00:00Z',
  periodEnd: '2026-12-28T14:00:00Z',
  totals: { reports: 4, restocks: 2, repairs: 1, attention: 1, empty: 0, low: 1, issues: 1 },
  stations: [
    {
      label: 'Test Building — Floor 1',
      floor: null,
      stockStatus: 'LOW',
      reportsSinceRestock: 2,
      hasOpenIssue: true,
    },
  ],
};
const config: MailConfig = {
  serviceRoleKey: 'test-service-key',
  supabaseUrl: 'https://project.example.invalid',
  resendApiKey: 'test-provider-key',
  from: 'HerAccess Test <onboarding@resend.dev>',
  to: 'owner@example.invalid',
  replyTo: 'owner@example.invalid',
  dashboardUrl: 'http://localhost:5174/staff',
  scheduledEnabled: false,
  environment: 'development',
};
function request(body: unknown = { mode: 'test' }, authorization = 'Bearer test-service-key') {
  return new Request('https://project.example.invalid/functions/v1/weekly-summary', {
    method: 'POST',
    headers: { Authorization: authorization, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}
function mockFetch(responses: Response[]) {
  return vi.fn<typeof fetch>().mockImplementation(() => {
    const next = responses.shift();
    return next ? Promise.resolve(next) : Promise.reject(new Error('Unexpected request'));
  });
}
const ready = () =>
  Response.json({ status: 'ready', deliveryId: 'delivery-1', leaseToken: 'lease-1', snapshot });
const now = () => new Date('2026-12-28T14:15:00Z');
function requestBody(init: RequestInit | undefined): string {
  if (typeof init?.body !== 'string') throw new Error('Expected a JSON request body');
  return init.body;
}

describe('weekly summary schedule', () => {
  it.each([
    ['2026-01-05T14:15:00Z', '2026-01-05T14:00:00.000Z'],
    ['2026-07-06T13:45:00Z', '2026-07-06T13:00:00.000Z'],
    ['2026-03-09T13:15:00Z', '2026-03-09T13:00:00.000Z'],
    ['2026-11-02T14:15:00Z', '2026-11-02T14:00:00.000Z'],
  ])('uses Monday 9 AM Detroit time for %s', (input, expected) => {
    expect(weeklyPeriodEnd(new Date(input))).toBe(expected);
  });
  it.each(['2026-12-27T14:00:00Z', '2026-12-28T13:59:00Z', '2026-12-28T15:00:00Z'])(
    'does not send outside Monday 9 AM: %s',
    (input) => {
      expect(weeklyPeriodEnd(new Date(input))).toBeNull();
    },
  );
});

describe('summary content', () => {
  it('keeps stock and technical issues separate, including a null floor', () => {
    const parsed = parseSnapshot(snapshot);
    expect(parsed.stations[0]?.floor).toBeNull();
    const message = renderSummary(parsed, config.dashboardUrl, true);
    expect(message.subject).toContain('[TEST]');
    expect(message.text).toContain('Reported running low; technical issue open');
    expect(message.text).toContain('4 student reports');
    expect(message.text).toContain('not a campus stock announcement');
  });
  it('escapes station names and the dashboard URL in HTML', () => {
    const parsed = parseSnapshot({
      ...snapshot,
      stations: [{ ...snapshot.stations[0], label: '<script>alert("x")</script>' }],
    });
    const message = renderSummary(parsed, 'https://example.invalid/staff?a=1&b=2', true);
    expect(message.html).not.toContain('<script>');
    expect(message.html).toContain('&lt;script&gt;');
    expect(message.html).toContain('?a=1&amp;b=2');
  });
  it('rejects malformed database values instead of announcing false stock', () => {
    expect(() =>
      parseSnapshot({ ...snapshot, totals: { ...snapshot.totals, attention: -1 } }),
    ).toThrow();
    expect(() =>
      parseSnapshot({ ...snapshot, stations: [{ ...snapshot.stations[0], stockStatus: 'FULL' }] }),
    ).toThrow();
    expect(() => parseSnapshot({ ...snapshot, periodEnd: 'bad-date' })).toThrow();
  });
  it('renders an empty attention list without inventing a stock claim', () => {
    const message = renderSummary(
      parseSnapshot({ ...snapshot, stations: [], totals: { ...snapshot.totals, attention: 0 } }),
      config.dashboardUrl,
      true,
    );
    expect(message.text).toContain('No outstanding refill or repair reports at the cutoff.');
    expect(message.text).not.toContain('All dispensers are stocked');
  });
});

describe('weekly email handler', () => {
  it('accepts an alternate service JWT after the Data API verifies its job-only grant', async () => {
    const transport = mockFetch([
      Response.json(true),
      ready(),
      Response.json({ id: 'provider-1' }),
      Response.json(true),
    ]);
    const handler = createWeeklySummaryHandler(config, { fetch: transport, now });
    const response = await handler(request({ mode: 'test' }, 'Bearer service.legacy.token'));
    expect(response.status).toBe(200);
    expect(transport.mock.calls[0]?.[0]).toBe(
      `${config.supabaseUrl}/rest/v1/rpc/weekly_summary_job_identity`,
    );
    expect(new Headers(transport.mock.calls[1]?.[1]?.headers).get('apikey')).toBe(
      'service.legacy.token',
    );
    expect(new Headers(transport.mock.calls[1]?.[1]?.headers).get('Authorization')).toBe(
      'Bearer service.legacy.token',
    );
  });
  it('rejects a JWT when the Data API refuses its job-only grant', async () => {
    const transport = mockFetch([new Response('', { status: 403 })]);
    const handler = createWeeklySummaryHandler(config, { fetch: transport, now });
    expect((await handler(request({ mode: 'test' }, 'Bearer staff.session.token'))).status).toBe(
      401,
    );
    expect(transport).toHaveBeenCalledTimes(1);
  });
  it('fails closed if alternate credential verification is unavailable', async () => {
    const transport = mockFetch([]);
    const handler = createWeeklySummaryHandler(config, { fetch: transport, now });
    expect((await handler(request({ mode: 'test' }, 'Bearer service.legacy.token'))).status).toBe(
      401,
    );
    expect(transport).toHaveBeenCalledTimes(1);
  });
  it.each(['', 'Bearer public-key', 'Bearer staff-session'])(
    'rejects an untrusted caller: %s',
    async (authorization) => {
      const transport = mockFetch([]);
      const handler = createWeeklySummaryHandler(config, { fetch: transport, now });
      expect((await handler(request({ mode: 'test' }, authorization))).status).toBe(401);
      expect(transport).not.toHaveBeenCalled();
    },
  );
  it('never accepts an empty configured service key', async () => {
    const handler = createWeeklySummaryHandler(
      { ...config, serviceRoleKey: '' },
      { fetch: mockFetch([]), now },
    );
    expect((await handler(request({}, 'Bearer '))).status).toBe(401);
  });
  it('requires POST and valid JSON', async () => {
    const handler = createWeeklySummaryHandler(config, { fetch: mockFetch([]), now });
    expect(
      (
        await handler(
          new Request('https://example.invalid', {
            headers: { Authorization: 'Bearer test-service-key' },
          }),
        )
      ).status,
    ).toBe(405);
    expect((await handler(request(null))).status).toBe(400);
    expect((await handler(request({ mode: 'unknown' }))).status).toBe(400);
  });
  it('rejects recipient overrides in the request body', async () => {
    const transport = mockFetch([]);
    const handler = createWeeklySummaryHandler(config, { fetch: transport, now });
    expect(
      (await handler(request({ mode: 'test', to: 'someone-else@example.invalid' }))).status,
    ).toBe(400);
    expect(transport).not.toHaveBeenCalled();
  });
  it('reports missing configuration without returning secret values', async () => {
    const transport = mockFetch([]);
    const handler = createWeeklySummaryHandler(
      { ...config, resendApiKey: '', to: '' },
      { fetch: transport, now },
    );
    const status = await handler(request({ mode: 'status' }));
    const body = await status.text();
    expect(body).toContain('RESEND_API_KEY');
    expect(body).toContain('WEEKLY_EMAIL_TO');
    expect(body).not.toContain(config.serviceRoleKey);
    expect(transport).not.toHaveBeenCalled();
    expect((await handler(request())).status).toBe(503);
  });
  it('keeps the recurring job disabled until explicitly enabled', async () => {
    const transport = mockFetch([]);
    const handler = createWeeklySummaryHandler(config, { fetch: transport, now });
    expect(await (await handler(request({ mode: 'weekly' }))).json()).toEqual({
      status: 'disabled',
    });
    expect(transport).not.toHaveBeenCalled();
  });
  it('checks Detroit time before making any external request', async () => {
    const transport = mockFetch([]);
    const handler = createWeeklySummaryHandler(
      { ...config, scheduledEnabled: true },
      { fetch: transport, now: () => new Date('2026-12-28T16:00:00Z') },
    );
    expect(await (await handler(request({ mode: 'weekly' }))).json()).toEqual({
      status: 'not_due',
    });
    expect(transport).not.toHaveBeenCalled();
  });
  it('requires a production dashboard URL and reply-to for production scheduling', async () => {
    const handler = createWeeklySummaryHandler(
      { ...config, environment: 'production', scheduledEnabled: true },
      { fetch: mockFetch([]), now },
    );
    expect((await handler(request({ mode: 'weekly' }))).status).toBe(503);
  });
  it('sends a labelled test email to the configured inbox and records its receipt', async () => {
    const transport = mockFetch([
      ready(),
      Response.json({ id: 'provider-1' }),
      Response.json(true),
    ]);
    const handler = createWeeklySummaryHandler(config, { fetch: transport, now });
    expect(await (await handler(request())).json()).toEqual({
      status: 'accepted',
      providerId: 'provider-1',
    });
    const emailCall = transport.mock.calls[1];
    const body = JSON.parse(requestBody(emailCall?.[1])) as Record<string, unknown>;
    expect(body.to).toEqual([config.to]);
    expect(body.from).toBe(config.from);
    expect(body.reply_to).toBe(config.replyTo);
    expect(body.subject).toContain('[TEST]');
    expect(new Headers(emailCall?.[1]?.headers).get('Idempotency-Key')).toBe(
      'heraccess-test-delivery-1',
    );
    expect(JSON.parse(requestBody(transport.mock.calls[2]?.[1]))).toEqual({
      p_delivery_id: 'delivery-1',
      p_lease_token: 'lease-1',
      p_provider_id: 'provider-1',
    });
  });
  it('labels scheduled development messages as test data too', async () => {
    const transport = mockFetch([
      ready(),
      Response.json({ id: 'provider-1' }),
      Response.json(true),
    ]);
    const handler = createWeeklySummaryHandler(
      { ...config, scheduledEnabled: true },
      { fetch: transport, now },
    );
    expect((await handler(request({ mode: 'weekly' }))).status).toBe(200);
    expect(requestBody(transport.mock.calls[1]?.[1])).toContain('[TEST]');
  });
  it.each(['sent', 'busy'])('does not send when the database claim is %s', async (status) => {
    const transport = mockFetch([Response.json({ status })]);
    const handler = createWeeklySummaryHandler(config, { fetch: transport, now });
    expect(await (await handler(request())).json()).toEqual({ status });
    expect(transport).toHaveBeenCalledTimes(1);
  });
  it('records a retryable provider failure without leaking its response', async () => {
    const transport = mockFetch([
      ready(),
      new Response('sensitive provider details', { status: 429 }),
      Response.json(true),
    ]);
    const handler = createWeeklySummaryHandler(config, { fetch: transport, now });
    const response = await handler(request());
    expect(response.status).toBe(502);
    expect(await response.text()).not.toContain('sensitive provider details');
    expect(JSON.parse(requestBody(transport.mock.calls[2]?.[1]))).toMatchObject({
      p_provider_id: null,
    });
  });
  it('does not mark an already accepted email failed when saving its receipt fails', async () => {
    const transport = mockFetch([
      ready(),
      Response.json({ id: 'provider-1' }),
      new Response('', { status: 500 }),
    ]);
    const handler = createWeeklySummaryHandler(config, { fetch: transport, now });
    const response = await handler(request());
    expect(response.status).toBe(502);
    expect(await response.text()).toContain('Provider accepted');
    expect(transport).toHaveBeenCalledTimes(3);
  });
  it('reports a safe provider reason without returning private error details', async () => {
    const transport = mockFetch([
      ready(),
      Response.json(
        {
          name: 'validation_error',
          message:
            'You can only send testing emails to your own email address (private@example.invalid).',
        },
        { status: 403 },
      ),
      Response.json(true),
    ]);
    const handler = createWeeklySummaryHandler(config, { fetch: transport, now });
    const response = await handler(request());
    const result: unknown = await response.json();
    expect(result).toMatchObject({
      stage: 'provider',
      providerStatus: 403,
      providerCode: 'validation_error',
      providerReason: 'test_recipient_restricted',
    });
    expect(JSON.stringify(result)).not.toContain('private@example.invalid');
  });
  it('does not expose an unrecognized provider code', async () => {
    const transport = mockFetch([
      ready(),
      Response.json({ name: 'private-provider-detail', message: 'sensitive' }, { status: 400 }),
      Response.json(true),
    ]);
    const handler = createWeeklySummaryHandler(config, { fetch: transport, now });
    const response = await handler(request());
    const body = await response.text();
    expect(body).toContain('"providerStatus":400');
    expect(body).not.toContain('private-provider-detail');
    expect(body).not.toContain('sensitive');
  });
});
