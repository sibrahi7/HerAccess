// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import StaffDashboard from './StaffDashboard';
import type { DatabaseOverview } from '../shared/rpcContracts';
import type { StaffApi } from './staffApi';
import {
  createDemoOverview,
  applyDemoAction,
  recentActivity,
  summarizeOverview,
} from './demoDashboard';
let server: DatabaseOverview;
let actionId = 0;
const api = {
  overview: vi.fn<StaffApi['overview']>(),
  activity: vi.fn<StaffApi['activity']>(),
  logAction: vi.fn<StaffApi['logAction']>(),
  manage: vi.fn<StaffApi['manage']>(),
};
function fixture(base = createDemoOverview(REFERENCE)): DatabaseOverview {
  return {
    ...base,
    currentUser: { id: 'test-staff', email: 'staff@example.invalid', role: 'staff' },
    summary: summarizeOverview(base),
  };
}

const REFERENCE = '2026-12-23T15:00:00.000Z';
const BRIGGS = 'ctc-briggs-main-womens';
let container: HTMLDivElement;
let root: Root;
const environment = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean };
const originalShow = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, 'showModal');
const originalClose = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, 'close');

function element<K extends keyof HTMLElementTagNameMap>(
  selector: string,
  tag: K,
): HTMLElementTagNameMap[K] {
  const found = container.querySelector<HTMLElementTagNameMap[K]>(selector);
  if (!found || found.localName !== tag) throw new Error(`Missing test element: ${selector}`);
  return found;
}

async function mount() {
  await act(async () => {
    await Promise.resolve();
    root.render(
      <StaffDashboard
        connection={{
          initial: server,
          activity: recentActivity(server),
          api,
          onSignOut: async () => {},
        }}
      />,
    );
  });
}

async function select(selector: string, value: string) {
  await act(async () => {
    await Promise.resolve();
    const control = element(selector, 'select');
    control.value = value;
    control.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

async function click(selector: string) {
  await act(async () => {
    await Promise.resolve();
    element(selector, 'button').click();
  });
}

async function enterNote(note: string) {
  await act(async () => {
    await Promise.resolve();
    const textarea = element('#staff-action-note', 'textarea');
    textarea.setRangeText(note, 0, textarea.value.length, 'end');
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

async function confirm() {
  await act(async () => {
    await Promise.resolve();
    element('dialog form', 'form').dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
  });
}

function row(id = BRIGGS) {
  return element(`tr[data-station="${id}"]`, 'tr');
}
async function openRestock() {
  await click(`tr[data-station="${BRIGGS}"] .staff-button--primary`);
}
async function openResolution() {
  await click(`tr[data-station="${BRIGGS}"] .staff-button--issue`);
}

beforeAll(() => {
  // jsdom has no top-layer dialog behavior; only provide its open/close primitives.
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value: function (this: HTMLDialogElement) {
      this.open = true;
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, 'close', {
    configurable: true,
    value: function (this: HTMLDialogElement) {
      this.open = false;
    },
  });
});

afterAll(() => {
  if (originalShow) Object.defineProperty(HTMLDialogElement.prototype, 'showModal', originalShow);
  else Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal');
  if (originalClose) Object.defineProperty(HTMLDialogElement.prototype, 'close', originalClose);
  else Reflect.deleteProperty(HTMLDialogElement.prototype, 'close');
});

beforeEach(() => {
  environment.IS_REACT_ACT_ENVIRONMENT = true;
  vi.clearAllMocks();
  server = fixture();
  actionId = 0;
  api.overview.mockImplementation(() => Promise.resolve(server));
  api.activity.mockImplementation(() => Promise.resolve(recentActivity(server)));
  api.logAction.mockImplementation((input) => {
    const result = applyDemoAction(server, input, {
      at: new Date().toISOString(),
      id: `test-${String(++actionId)}`,
    });
    if (!result.ok) return Promise.reject(new Error(result.error));
    server = fixture(result.overview);
    return Promise.resolve(server);
  });
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(REFERENCE));
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    callback(0);
    return 0;
  });
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => {
    await Promise.resolve();
    root.unmount();
  });
  container.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  delete environment.IS_REACT_ACT_ENVIRONMENT;
});

describe('database-connected WRC directory', () => {
  it('shows a database connection and never advertises simulated reports', async () => {
    await mount();
    const banner = element('.staff-connection-banner', 'aside').textContent;
    expect(banner).toContain('Connected to the reporting database.');
    expect(banner).toContain('Use “Refresh updates” to load the latest reports.');
    expect(banner).not.toContain('Demo only');
    expect(element('.staff-result-count', 'p').textContent).toContain('Showing 5 of 59');
    expect(container.querySelector('input[type="email"]')).toBeNull();
  });

  it('shows all individual supply points including baskets and keeps unknown stock explicit', async () => {
    await mount();
    await select('#staff-status', 'all');
    expect(container.querySelectorAll('tr[data-station]')).toHaveLength(59);
    expect(row('ctc-childrens-institute-north-womens').textContent).toContain('Basket');
    expect(row('ctc-childrens-institute-north-womens').textContent).toContain('No report data');
    expect(row('ctc-childrens-institute-north-womens').textContent).not.toContain(
      'Products available',
    );
    expect(row('ctc-strong-gn-132').textContent).toContain('Not listed');
  });

  it('combines building and stock filters and applies the building to activity', async () => {
    await mount();
    await select('#staff-building', 'student-center');
    expect(container.querySelectorAll('tr[data-station]')).toHaveLength(1);
    await select('#staff-status', 'AVAILABLE');
    expect(row('ctc-student-center-f2-gn').textContent).toContain('Products available');
    const entries = container.querySelectorAll('.staff-activity-feed .staff-activity-location');
    expect(entries).toHaveLength(5);
    expect(
      Array.from(entries).every((entry) => entry.textContent?.includes('Student Center') === true),
    ).toBe(true);
  });

  it('shows a useful empty state when a database building has no matching reports', async () => {
    await mount();
    await select('#staff-building', 'childrens-institute');
    await select('#staff-status', 'EMPTY');
    expect(container.textContent).toContain('No stations match these filters');
    expect(container.textContent).toContain('No activity for this building yet.');
    await click('.staff-empty button');
    expect(container.querySelectorAll('tr[data-station]')).toHaveLength(59);
  });

  it('filters technical issues independently of stock availability', async () => {
    await mount();
    await select('#staff-status', 'ISSUE');
    expect(container.querySelectorAll('tr[data-station]')).toHaveLength(2);
    expect(row('ctc-halle-ground-womens-g07a').textContent).toContain('Products available');
    expect(row('ctc-halle-ground-womens-g07a').textContent).toContain('Technical issue open');
    expect(row().textContent).toContain('Reported empty');
  });

  it('names the exact station before a restock and lets staff cancel without changing it', async () => {
    await mount();
    const before = row().textContent;
    await openRestock();
    expect(element('dialog', 'dialog').open).toBe(true);
    expect(element('.staff-dialog-location', 'p').textContent).toContain('Briggs Hall');
    expect(element('dialog', 'dialog').textContent).toContain(
      'Any open technical issue stays open.',
    );
    await click('dialog button[type="button"]');
    expect(container.querySelector('dialog')).toBeNull();
    expect(row().textContent).toBe(before);
  });

  it('supports Escape cancellation without recording a confirmation', async () => {
    await mount();
    const before = row().textContent;
    await openResolution();
    await act(async () => {
      await Promise.resolve();
      element('dialog', 'dialog').dispatchEvent(new Event('cancel', { cancelable: true }));
    });
    expect(container.querySelector('dialog')).toBeNull();
    expect(row().textContent).toBe(before);
  });

  it('restocks the station while keeping its technical issue and adding a staff confirmation', async () => {
    await mount();
    await openRestock();
    await enterNote('Refilled the basket.');
    await confirm();
    expect(container.querySelector('dialog')).toBeNull();
    expect(row().textContent).toContain('Products available');
    expect(row().textContent).toContain('Technical issue open');
    expect(row().querySelector('.staff-count')?.textContent).toBe('0');
    expect(element('.staff-success', 'p').textContent).toContain('Restock saved for');
    const newest = container.querySelector('.staff-activity-feed li');
    expect(newest?.textContent).toContain('Staff confirmed');
    expect(newest?.textContent).toContain('Refilled the basket.');
    expect(newest?.textContent).toContain('Demo staff member');
  });

  it('resolves an issue while leaving an empty station and its report count unchanged', async () => {
    await mount();
    await openResolution();
    await confirm();
    expect(row().textContent).toContain('Reported empty');
    expect(row().textContent).not.toContain('Technical issue open');
    expect(row().querySelector('.staff-count')?.textContent).toBe('2');
    expect(row().querySelector('.staff-button--issue')).toBeNull();
  });

  it('removes a station from needs attention only after both its refill and repair are confirmed', async () => {
    await mount();
    await openRestock();
    await confirm();
    await openResolution();
    await confirm();
    expect(container.querySelector(`tr[data-station="${BRIGGS}"]`)).toBeNull();
    expect(element('.staff-result-count', 'p').textContent).toContain('Showing 4 of 59');
    await select('#staff-status', 'all');
    expect(row().textContent).toContain('Products available');
  });

  it('shows and hides a station history with separately labelled report and confirmation entries', async () => {
    await mount();
    await click(`tr[data-station="${BRIGGS}"] .staff-button--quiet`);
    const history = element(`#staff-history-${BRIGGS}`, 'section');
    expect(history.closest('tr')?.hidden).toBe(false);
    expect(history.textContent).toContain('Student report');
    expect(history.textContent).toContain('Staff confirmed');
    await click(`tr[data-station="${BRIGGS}"] .staff-button--quiet`);
    expect(history.closest('tr')?.hidden).toBe(true);
  });

  it('renders staff notes as text rather than markup', async () => {
    await mount();
    await openRestock();
    await enterNote('<img src=x onerror=alert(1)>');
    await confirm();
    expect(container.querySelector('.staff-activity-feed li')?.textContent).toContain(
      '<img src=x onerror=alert(1)>',
    );
    expect(container.querySelector('img')).toBeNull();
  });

  it('handles an action error without dismissing the dialog or changing the station', async () => {
    await mount();
    const before = row().textContent;
    await openRestock();
    api.logAction.mockRejectedValueOnce(new Error('The update could not be saved.'));
    await confirm();
    expect(element('#staff-action-error', 'p').textContent).toContain(
      'The update could not be saved.',
    );
    expect(element('dialog', 'dialog').open).toBe(true);
    expect(row().textContent).toBe(before);
  });

  it('loads new database buildings without requiring a bundled catalog update', async () => {
    const station = server.stations[0];
    if (!station) throw new Error('Missing station fixture');
    server = {
      ...server,
      stations: [
        {
          ...station,
          location: {
            ...station.location,
            buildingId: 'test-building',
            buildingName: 'Test Building',
          },
        },
      ],
    };
    await mount();
    expect(element('#staff-building', 'select').textContent).toContain('Test Building');
    await select('#staff-building', 'test-building');
    expect(container.querySelectorAll('tr[data-station]')).toHaveLength(1);
  });

  it('saves actions only through the authenticated API adapter', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const storageSpy = vi.spyOn(Storage.prototype, 'setItem');
    const requestSpy = vi.spyOn(XMLHttpRequest.prototype, 'open');
    await mount();
    await openRestock();
    await confirm();
    expect(api.logAction).toHaveBeenCalledWith(
      expect.objectContaining({ locationId: BRIGGS, kind: 'RESTOCK' }),
    );
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(storageSpy).not.toHaveBeenCalled();
    expect(requestSpy).not.toHaveBeenCalled();
  });

  it('restores saved database status when the dashboard is opened again', async () => {
    await mount();
    await openRestock();
    await confirm();
    expect(row().textContent).toContain('Products available');
    await act(async () => {
      await Promise.resolve();
      root.unmount();
    });
    root = createRoot(container);
    await mount();
    expect(row().textContent).toContain('Products available');
  });
});
