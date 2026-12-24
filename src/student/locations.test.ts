import { describe, expect, it } from 'vitest';
import { LOCATION_DIRECTORY, REPORT_LOCATIONS } from './locations';
import {
  getLocationPath,
  getLocationUrl,
  getQrSelection,
  prepareReportPreview,
} from './reportDraft';

describe('Changing the Cycle location directory', () => {
  it('assigns a distinct identifier to every individually listed supply point', () => {
    const ids = REPORT_LOCATIONS.map((location) => location.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((id) => /^ctc-[a-z0-9-]+$/.test(id))).toBe(true);
  });

  it('uses real source descriptions instead of demo buildings', () => {
    expect(REPORT_LOCATIONS.some((location) => location.buildingName === 'Downing Hall')).toBe(
      true,
    );
    expect(REPORT_LOCATIONS.some((location) => location.buildingName === 'Halle Library')).toBe(
      true,
    );
    expect(
      REPORT_LOCATIONS.some((location) => /placeholder|Building [ABC]\b/.test(location.label)),
    ).toBe(false);
  });

  it('keeps separate Student Center floors as separate QR targets', () => {
    const first = REPORT_LOCATIONS.find((location) => location.id === 'ctc-student-center-f1-gn');
    const second = REPORT_LOCATIONS.find((location) => location.id === 'ctc-student-center-f2-gn');
    expect(first?.floor).toBe('Floor 1');
    expect(second?.floor).toBe('Floor 2');
    expect(first?.id).not.toBe(second?.id);
  });

  it('keeps the two Gervin restroom placements separate', () => {
    const points = REPORT_LOCATIONS.filter((location) => location.buildingId === 'gervin');
    expect(points.map((location) => location.description)).toEqual([
      "Inside the women's bathroom by Section 202",
      "Inside the women's bathroom by Section 214/215",
    ]);
  });

  it('does not infer floor numbers from Room 132 or Room 108', () => {
    expect(
      REPORT_LOCATIONS.find((location) => location.id === 'ctc-strong-gn-132')?.floor,
    ).toBeNull();
    expect(
      REPORT_LOCATIONS.find((location) => location.id === 'ctc-judy-sturgis-hill-womens-108')
        ?.floor,
    ).toBeNull();
  });

  it('preserves Ground floor and Main floor wording from the source', () => {
    expect(
      REPORT_LOCATIONS.find((location) => location.id === 'ctc-halle-ground-womens-g07a')?.floor,
    ).toBe('Ground floor');
    expect(REPORT_LOCATIONS.find((location) => location.id === 'ctc-briggs-main-mens')?.floor).toBe(
      'Main floor',
    );
  });

  it('keeps all-three-floor and all-four-floor groups pending instead of inventing rooms', () => {
    for (const buildingId of ['boone', 'pierce', 'welch', 'honors']) {
      const building = LOCATION_DIRECTORY.find((item) => item.id === buildingId);
      expect(building?.locations).toHaveLength(0);
      expect(building?.pending.length).toBeGreaterThan(0);
    }
  });

  it('includes listed baskets as individual supply points', () => {
    expect(
      REPORT_LOCATIONS.find((location) => location.id === 'ctc-briggs-main-mens')?.fixture,
    ).toBe('basket');
    expect(
      REPORT_LOCATIONS.find((location) => location.id === 'ctc-briggs-main-womens')?.fixture,
    ).toBe('basket');
  });

  it('does not activate fixtures marked coming soon', () => {
    expect(
      REPORT_LOCATIONS.filter((location) => location.buildingId === 'pease').every(
        (location) => location.fixture === 'dispenser',
      ),
    ).toBe(true);
    expect(REPORT_LOCATIONS.some((location) => /pressbox|coming soon/i.test(location.label))).toBe(
      false,
    );
  });

  it('does not substitute the map center for missing station coordinates', () => {
    expect(
      REPORT_LOCATIONS.every(
        (location) => location.latitude === null && location.longitude === null,
      ),
    ).toBe(true);
  });
});

describe('location-specific QR links', () => {
  it('round-trips every individual location through its own QR URL', () => {
    const urls = REPORT_LOCATIONS.map((location) =>
      getLocationUrl(location.id, 'https://example.org/'),
    );
    expect(new Set(urls).size).toBe(REPORT_LOCATIONS.length);
    for (const [index, url] of urls.entries()) {
      expect(getQrSelection(new URL(url).search).locationId).toBe(REPORT_LOCATIONS[index]?.id);
    }
  });

  it('replaces an old query and fragment instead of creating duplicate location parameters', () => {
    const url = new URL(
      getLocationUrl('ctc-downing-f1-gn', 'https://example.org/staff?location=old#section'),
    );
    expect(url.pathname).toBe('/');
    expect(url.searchParams.getAll('location')).toEqual(['ctc-downing-f1-gn']);
    expect(url.hash).toBe('');
  });

  it('rejects an unknown or pending location instead of producing a misleading QR link', () => {
    expect(() => getLocationPath('unknown')).toThrow();
    expect(() => getLocationPath('pending:boone')).toThrow();
    expect(prepareReportPreview({ locationId: 'pending:boone', kind: 'EMPTY', note: '' }).ok).toBe(
      false,
    );
  });

  it('does not pick one of two conflicting location parameters', () => {
    expect(
      getQrSelection('?location=ctc-downing-f1-gn&location=ctc-halle-ground-womens-g07a'),
    ).toEqual({ locationId: '', hasUnknownLocation: true });
  });

  it('rejects non-web and credential-bearing addresses', () => {
    expect(() => getLocationUrl('ctc-downing-f1-gn', 'file:///tmp/index.html')).toThrow();
    expect(() =>
      getLocationUrl('ctc-downing-f1-gn', 'https://name:password@example.org/'),
    ).toThrow();
  });
});
