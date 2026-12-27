import { describe, expect, it, vi } from 'vitest';
import { REPORT_LOCATIONS } from './locations';
import { cooldownRemaining, publicApi, rememberReport, restockWording } from './publicApi';
const config = { url: 'https://example.supabase.co', publishableKey: 'sb_publishable_test' };
describe('anonymous report RPC transport', () => {
  it('calls only the public RPC and supplies the publishable key', async () => {
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(JSON.stringify({ locations: [] }), { status: 200 }));
    expect(await publicApi(config, request).statuses()).toEqual([]);
    expect(request).toHaveBeenCalledWith(
      'https://example.supabase.co/rest/v1/rpc/get_location_statuses',
      expect.objectContaining({
        method: 'POST',
        headers: { apikey: 'sb_publishable_test', 'Content-Type': 'application/json' },
      }),
    );
  });
  it('sends the location, choice and issue note without a student identity', async () => {
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        new Response(JSON.stringify({ accepted: true, location: null }), { status: 200 }),
      );
    await publicApi(config, request).submit(
      {
        locationId: REPORT_LOCATIONS[0]?.id ?? '',
        locationLabel: 'Test',
        kind: 'ISSUE',
        reportLabel: 'Needs attention',
        note: 'Jammed',
      },
      '',
    );
    const args = request.mock.calls[0];
    const init = args?.[1];
    expect(init?.body).toBe(
      JSON.stringify({
        p_location_id: REPORT_LOCATIONS[0]?.id,
        p_level: 'ISSUE',
        p_note: 'Jammed',
        p_trap: '',
      }),
    );
  });
  it('shows the server hourly-limit message on HTTP 429', async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValue(new Response('{}', { status: 429 }));
    await expect(publicApi(config, request).statuses()).rejects.toThrow('Too many reports');
  });
});
describe('anonymous browser cooldown', () => {
  it('stores only the station and last-submit time, with no device identifier', () => {
    const setItem = vi.fn();
    rememberReport('station', 1000, { setItem });
    expect(setItem).toHaveBeenCalledWith('ctc-report-time:station', '1000');
  });
  it('expires after ten minutes and tolerates unavailable or invalid storage', () => {
    expect(cooldownRemaining('station', 2000, { getItem: () => '1000' })).toBe(599000);
    expect(cooldownRemaining('station', 601000, { getItem: () => '1000' })).toBe(0);
    expect(cooldownRemaining('station', 1000, { getItem: () => 'bad' })).toBe(0);
    expect(
      cooldownRemaining('station', 1000, {
        getItem: () => {
          throw new Error('blocked');
        },
      }),
    ).toBe(0);
  });
});
describe('Detroit restock wording', () => {
  it.each([
    ['2026-12-24T14:00:00Z', 'today'],
    ['2026-12-23T14:00:00Z', 'yesterday'],
    ['2026-12-22T14:00:00Z', 'this week'],
    ['2026-12-17T14:00:00Z', 'this week'],
    ['2026-12-16T14:00:00Z', 'this month'],
    ['2026-11-24T14:00:00Z', 'this month'],
    ['2026-11-23T14:00:00Z', 'over a month ago'],
  ])('formats %s as %s', (at, label) => {
    expect(restockWording(at, '2026-12-24T15:00:00Z')).toBe(
      `Restocked ${label} · confirmed by WRC staff`,
    );
  });
  it('uses calendar days across the fall daylight-saving change', () => {
    expect(restockWording('2026-11-01T04:30:00Z', '2026-11-02T05:30:00Z')).toContain('yesterday');
  });
  it('makes a missing restock explicit', () => {
    expect(restockWording(null, '2026-12-24T15:00:00Z')).toBe('No restock recorded yet');
  });
});
