import { describe, expect, it } from 'vitest';
import { REPORT_LOCATIONS } from '../student/locations';
import {
  applyDemoAction,
  createDemoOverview,
  filterStations,
  formatStaffTime,
  needsAttention,
  recentActivity,
  STAFF_NOTE_LIMIT,
  summarizeOverview,
} from './demoDashboard';
import type { StaffActionInput, StaffOverview } from './staffTypes';

const REFERENCE = '2026-12-23T15:00:00.000Z';
const ACTION_TIME = '2026-12-23T15:01:00.000Z';
const BRIGGS = 'ctc-briggs-main-womens';
const HALLE = 'ctc-halle-ground-womens-g07a';

function station(overview: StaffOverview, id: string) {
  const found = overview.stations.find((item) => item.location.id === id);
  if (!found) throw new Error(`Missing fixture: ${id}`);
  return found;
}

function action(overview: StaffOverview, input: StaffActionInput, id = 'test-action') {
  const result = applyDemoAction(overview, input, { at: ACTION_TIME, id });
  if (!result.ok) throw new Error(result.error);
  return result.overview;
}

describe('staff demo directory and filters', () => {
  it('uses the real directory without inventing stock for unreported stations', () => {
    const overview = createDemoOverview(REFERENCE);
    expect(overview.stations.map((row) => row.location.id)).toEqual(
      REPORT_LOCATIONS.map((location) => location.id),
    );
    const unknown = filterStations(overview, 'all', 'UNKNOWN');
    expect(unknown).toHaveLength(51);
    expect(
      unknown.every(
        (row) => row.lastRestock === null && row.history.length === 0 && !needsAttention(row),
      ),
    ).toBe(true);
    expect(station(overview, 'ctc-strong-gn-132').location.floor).toBeNull();
  });

  it('counts a station with both an empty report and an issue only once in needs attention', () => {
    expect(summarizeOverview(createDemoOverview(REFERENCE))).toEqual({
      attention: 5,
      empty: 2,
      low: 2,
      issues: 2,
      restocked: 6,
    });
  });

  it('filters stock and technical issues independently', () => {
    const overview = createDemoOverview(REFERENCE);
    expect(filterStations(overview, 'all', 'EMPTY').map((row) => row.location.id)).toContain(
      BRIGGS,
    );
    expect(filterStations(overview, 'all', 'ISSUE').map((row) => row.location.id)).toEqual(
      expect.arrayContaining([BRIGGS, HALLE]),
    );
    expect(filterStations(overview, 'all', 'AVAILABLE').map((row) => row.location.id)).toContain(
      HALLE,
    );
    expect(filterStations(overview, 'all', 'attention')).toHaveLength(5);
    expect(filterStations(overview, 'all', 'LOW')).toHaveLength(2);
    expect(filterStations(overview, 'all', 'all')).toHaveLength(59);
  });

  it('combines the building and status filters', () => {
    const overview = createDemoOverview(REFERENCE);
    expect(
      filterStations(overview, 'student-center', 'attention').map((row) => row.location.id),
    ).toEqual(['ctc-student-center-f1-gn']);
    expect(filterStations(overview, 'student-center', 'all')).toHaveLength(3);
    expect(filterStations(overview, 'boone', 'all')).toEqual([]);
  });

  it('orders activity newest first and limits it to the selected building', () => {
    const overview = createDemoOverview(REFERENCE);
    const activity = recentActivity(overview, 'student-center');
    expect(activity).toHaveLength(5);
    expect(activity.every((event) => event.location.buildingId === 'student-center')).toBe(true);
    expect(activity.map((event) => Date.parse(event.at))).toEqual(
      activity.map((event) => Date.parse(event.at)).sort((first, second) => second - first),
    );
    expect(recentActivity(overview, 'boone')).toEqual([]);
  });

  it('rejects an invalid reference timestamp', () => {
    expect(() => createDemoOverview('invalid')).toThrow('reference time');
  });
});

describe('separate demo restocks and technical resolutions', () => {
  it('resets stock and report counts on a restock while preserving the open mechanical issue', () => {
    const overview = createDemoOverview(REFERENCE);
    const before = structuredClone(overview);
    const updated = action(overview, {
      locationId: BRIGGS,
      kind: 'RESTOCK',
      note: '  Refilled the basket.  ',
    });
    const row = station(updated, BRIGGS);
    expect(row.stockStatus).toBe('AVAILABLE');
    expect(row.reportsSinceRestock).toBe(0);
    expect(row.openIssue).toEqual(station(overview, BRIGGS).openIssue);
    expect(row.lastRestock).toMatchObject({
      at: ACTION_TIME,
      actor: 'Demo staff member',
      note: 'Refilled the basket.',
    });
    expect(row.latestReportAt).toBe(station(overview, BRIGGS).latestReportAt);
    expect(needsAttention(row)).toBe(true);
    expect(overview).toEqual(before);
    expect(station(updated, HALLE)).toBe(station(overview, HALLE));
  });

  it('resolves a mechanical issue without implying that an empty station was refilled', () => {
    const overview = createDemoOverview(REFERENCE);
    const updated = action(overview, { locationId: BRIGGS, kind: 'RESOLVE_ISSUE', note: '' });
    const row = station(updated, BRIGGS);
    expect(row.openIssue).toBeNull();
    expect(row.stockStatus).toBe('EMPTY');
    expect(row.reportsSinceRestock).toBe(2);
    expect(row.lastRestock).toEqual(station(overview, BRIGGS).lastRestock);
    expect(needsAttention(row)).toBe(true);
  });

  it('removes an already stocked station from needs attention when its issue is resolved', () => {
    const updated = action(createDemoOverview(REFERENCE), {
      locationId: HALLE,
      kind: 'RESOLVE_ISSUE',
      note: 'Handle repaired.',
    });
    expect(needsAttention(station(updated, HALLE))).toBe(false);
    expect(filterStations(updated, 'all', 'attention').map((row) => row.location.id)).not.toContain(
      HALLE,
    );
  });

  it('preserves all history and appends who, when and the staff note for each action', () => {
    const overview = createDemoOverview(REFERENCE);
    const first = action(
      overview,
      { locationId: BRIGGS, kind: 'RESTOCK', note: '' },
      'restock-one',
    );
    const second = action(
      first,
      { locationId: BRIGGS, kind: 'RESOLVE_ISSUE', note: 'Holder repaired.' },
      'resolve-one',
    );
    const history = station(second, BRIGGS).history;
    expect(history.slice(0, -2)).toEqual(station(overview, BRIGGS).history);
    expect(history.slice(-2).map((event) => event.kind)).toEqual(['RESTOCK', 'RESOLVE_ISSUE']);
    expect(history.at(-1)).toMatchObject({
      actor: 'Demo staff member',
      at: ACTION_TIME,
      note: 'Holder repaired.',
    });
    expect(history.at(-2)).not.toHaveProperty('note');
  });

  it('counts repeated restocks of one station only once in the seven-day summary', () => {
    const overview = createDemoOverview(REFERENCE);
    const first = action(overview, { locationId: BRIGGS, kind: 'RESTOCK', note: '' }, 'one');
    const second = action(first, { locationId: BRIGGS, kind: 'RESTOCK', note: '' }, 'two');
    expect(summarizeOverview(second).restocked).toBe(summarizeOverview(first).restocked);
  });

  it('requires a known station and an existing issue for resolution', () => {
    const overview = createDemoOverview(REFERENCE);
    expect(
      applyDemoAction(
        overview,
        { locationId: 'missing', kind: 'RESTOCK', note: '' },
        { at: ACTION_TIME, id: 'one' },
      ),
    ).toHaveProperty('error', expect.stringContaining('not in the directory'));
    expect(
      applyDemoAction(
        overview,
        { locationId: 'ctc-downing-f1-gn', kind: 'RESOLVE_ISSUE', note: '' },
        { at: ACTION_TIME, id: 'two' },
      ),
    ).toHaveProperty('error', expect.stringContaining('no open technical issue'));
  });

  it('accepts a note at the limit and rejects oversized notes', () => {
    const overview = createDemoOverview(REFERENCE);
    expect(
      action(overview, { locationId: BRIGGS, kind: 'RESTOCK', note: 'x'.repeat(STAFF_NOTE_LIMIT) })
        .stations,
    ).toHaveLength(59);
    expect(
      applyDemoAction(
        overview,
        { locationId: BRIGGS, kind: 'RESTOCK', note: 'x'.repeat(STAFF_NOTE_LIMIT + 1) },
        { at: ACTION_TIME, id: 'too-long' },
      ),
    ).toHaveProperty('error', expect.stringContaining('500'));
  });

  it.each(['invalid', '2026-12-23T14:59:59.000Z'])(
    'rejects invalid or backdated action time: %s',
    (at) => {
      expect(
        applyDemoAction(
          createDemoOverview(REFERENCE),
          { locationId: BRIGGS, kind: 'RESTOCK', note: '' },
          { at, id: 'one' },
        ).ok,
      ).toBe(false);
    },
  );

  it('rejects duplicate action identifiers', () => {
    const overview = createDemoOverview(REFERENCE);
    const first = action(overview, { locationId: BRIGGS, kind: 'RESTOCK', note: '' }, 'duplicate');
    expect(
      applyDemoAction(
        first,
        { locationId: BRIGGS, kind: 'RESTOCK', note: '' },
        { at: ACTION_TIME, id: 'duplicate' },
      ).ok,
    ).toBe(false);
  });

  it('starts with the original sample state in a new page session', () => {
    const overview = createDemoOverview(REFERENCE);
    const changed = action(overview, { locationId: BRIGGS, kind: 'RESTOCK', note: '' });
    expect(station(changed, BRIGGS).stockStatus).toBe('AVAILABLE');
    expect(station(createDemoOverview(REFERENCE), BRIGGS).stockStatus).toBe('EMPTY');
  });
});

describe('exact Detroit timestamps', () => {
  it('formats 9 am in Detroit with the correct winter and summer time zones', () => {
    expect(formatStaffTime('2026-12-23T14:00:00Z')).toContain('9:00:00 AM EST');
    expect(formatStaffTime('2026-07-01T13:00:00Z')).toContain('9:00:00 AM EDT');
  });
  it('handles missing and invalid timestamps explicitly', () => {
    expect(formatStaffTime(null)).toBe('No record');
    expect(formatStaffTime('invalid')).toBe('Time unavailable');
  });
});
