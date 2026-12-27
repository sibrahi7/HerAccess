import { describe, expect, it } from 'vitest';
import { createDemoOverview, summarizeOverview } from '../staff/demoDashboard';
import { REPORT_LOCATIONS } from '../student/locations';
import {
  parseActivity,
  parseOverview,
  parsePublicStatuses,
  parseReportResult,
  parseStaffList,
} from './rpcContracts';
const reference = '2026-12-24T15:00:00Z';
const demo = createDemoOverview(reference);
const overview = {
  ...demo,
  currentUser: { id: 'test-user', email: 'tester@example.invalid', role: 'admin' },
  summary: summarizeOverview(demo),
};
const publicRow = {
  ...REPORT_LOCATIONS[0],
  stockStatus: 'EMPTY',
  hasOpenIssue: false,
  lastRestockedAt: null,
  nearestLocation: null,
};
describe('validated database RPC responses', () => {
  it('accepts an overview with separate stock, issue, actor and history fields', () => {
    const parsed = parseOverview(overview);
    expect(parsed.stations).toHaveLength(59);
    expect(parsed.currentUser.role).toBe('admin');
    expect(parsed.stations.some((row) => row.openIssue && row.stockStatus === 'EMPTY')).toBe(true);
  });
  it('rejects unrecognized roles and missing database summaries', () => {
    expect(() =>
      parseOverview({ ...overview, currentUser: { ...overview.currentUser, role: 'owner' } }),
    ).toThrow('unexpected response');
    expect(() => parseOverview(demo)).toThrow('unexpected response');
  });
  it('does not convert an invalid status or timestamp into green', () => {
    expect(() =>
      parsePublicStatuses({ locations: [{ ...publicRow, stockStatus: 'FULL' }] }),
    ).toThrow();
    expect(() =>
      parsePublicStatuses({ locations: [{ ...publicRow, lastRestockedAt: 'bad' }] }),
    ).toThrow();
  });
  it('validates the returned nearest-location name without calculating distances', () => {
    const rows = parsePublicStatuses({
      locations: [{ ...publicRow, nearestLocation: { id: 'another', label: 'Another location' } }],
    });
    expect(rows[0]?.nearestLocation?.label).toBe('Another location');
  });
  it('accepts saved reports and the silent trap response', () => {
    expect(parseReportResult({ accepted: true, location: publicRow })?.stockStatus).toBe('EMPTY');
    expect(parseReportResult({ accepted: true, location: null })).toBeNull();
    expect(() => parseReportResult({ accepted: false, location: null })).toThrow();
  });
  it('validates staff access flags and roles', () => {
    expect(
      parseStaffList([
        { email: 'staff@example.invalid', role: 'staff', active: true, permanent: false },
      ])[0]?.active,
    ).toBe(true);
    expect(() =>
      parseStaffList([{ email: 'x', role: 'admin', active: 'yes', permanent: false }]),
    ).toThrow();
  });
  it('rejects malformed activity items', () => {
    expect(parseActivity([])).toEqual([]);
    expect(() => parseActivity([{ kind: 'BROKEN' }])).toThrow();
  });
});
