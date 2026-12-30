// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PublicStatus } from '../shared/rpcContracts';
import { REPORT_LOCATIONS } from './locations';
import type { PublicApi } from './publicApi';
import ConnectedStudentPage from './ConnectedStudentPage';
const config = { url: 'https://example.supabase.co', publishableKey: 'sb_publishable_test' };
const locations: readonly PublicStatus[] = REPORT_LOCATIONS.map((location) => ({
  ...location,
  stockStatus: 'UNKNOWN',
  lastRestockedAt: null,
  hasOpenIssue: false,
  nearestLocation: null,
}));
const id = 'ctc-downing-f1-gn';
const environment = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean };
let container: HTMLDivElement;
let root: Root;
const api = { statuses: vi.fn<PublicApi['statuses']>(), submit: vi.fn<PublicApi['submit']>() };
function element<K extends keyof HTMLElementTagNameMap>(
  selector: string,
  tag: K,
): HTMLElementTagNameMap[K] {
  const found = container.querySelector<HTMLElementTagNameMap[K]>(selector);
  if (!found || found.localName !== tag) throw new Error(`Missing ${selector}`);
  return found;
}
async function mount(search = '') {
  await act(async () => {
    await Promise.resolve();
    root.render(<ConnectedStudentPage config={config} source={api} initialSearch={search} />);
  });
}
async function selectLocation(value: string) {
  await act(async () => {
    await Promise.resolve();
    const select = element('#student-location', 'select');
    select.value = value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
}
async function choose(kind: string) {
  await act(async () => {
    await Promise.resolve();
    element(`input[value="${kind}"]`, 'input').click();
  });
}
async function submit() {
  await act(async () => {
    await Promise.resolve();
    element('form', 'form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
}
beforeEach(() => {
  environment.IS_REACT_ACT_ENVIRONMENT = true;
  vi.stubGlobal('requestAnimationFrame', () => 0);
  vi.clearAllMocks();
  window.localStorage.clear();
  api.statuses.mockResolvedValue(locations);
  api.submit.mockImplementation((report) => {
    const original = locations.find((item) => item.id === report.locationId);
    if (!original) throw new Error('Missing location fixture');
    return Promise.resolve({ ...original, stockStatus: 'EMPTY' });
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
  window.history.replaceState({}, '', '/');
  window.localStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  delete environment.IS_REACT_ACT_ENVIRONMENT;
});
describe('connected anonymous student reporting', () => {
  it('includes newly returned database buildings without a static catalog fallback', async () => {
    const first = locations[0];
    if (!first) throw new Error('Missing fixture');
    api.statuses.mockResolvedValue([
      {
        ...first,
        id: 'test-station',
        buildingId: 'test-building',
        buildingName: 'Test Building',
        label: 'Test Building — Test restroom',
      },
    ]);
    await mount('?location=test-station');
    expect(element('#student-location', 'select').value).toBe('test-station');
    expect(element('#student-location', 'select').textContent).toContain(
      'Test Building — Test restroom',
    );
    expect(element('#student-location', 'select').textContent).not.toContain('Downing Hall');
  });
  it('loads the active database directory and preselects the QR location', async () => {
    await mount(`?location=${id}`);
    expect(element('#student-location', 'select').value).toBe(id);
    expect(container.textContent).toContain('No report data');
    expect(container.textContent).toContain('No restock recorded yet');
    expect(container.textContent).toContain('Location selected from the QR code');
  });
  it('does not accept an unknown QR location', async () => {
    await mount('?location=unknown');
    expect(element('#student-location', 'select').value).toBe('');
    expect(container.textContent).toContain('This QR location is not recognized');
  });
  it('saves a report and shows only the returned database status', async () => {
    await mount();
    await selectLocation(id);
    await choose('EMPTY');
    await submit();
    expect(api.submit).toHaveBeenCalledWith(
      expect.objectContaining({ locationId: id, kind: 'EMPTY' }),
      '',
    );
    expect(container.textContent).toContain('Your report was saved');
    expect(container.textContent).toContain('Reported empty');
  });
  it('keeps the form available when saving fails and makes no success claim', async () => {
    api.submit.mockRejectedValue(new Error('Your report could not be confirmed.'));
    await mount();
    await selectLocation(id);
    await choose('EMPTY');
    await submit();
    expect(container.textContent).toContain('could not be confirmed');
    expect(container.textContent).not.toContain('Your report was saved');
    expect(container.querySelector('form')).not.toBeNull();
  });
  it('enforces the ten-minute browser cooldown without creating a student account', async () => {
    window.localStorage.setItem(`ctc-report-time:${id}`, String(Date.now()));
    await mount();
    await selectLocation(id);
    await choose('LOW');
    await submit();
    expect(api.submit).not.toHaveBeenCalled();
    expect(container.textContent).toContain('Please wait 10 minutes');
    expect(container.querySelector('input[type="email"]')).toBeNull();
  });
  it('shows the server-provided available alternative after a problem report', async () => {
    const first = locations.find((item) => item.id === id);
    if (!first) throw new Error('Missing fixture');
    api.submit.mockResolvedValue({
      ...first,
      stockStatus: 'EMPTY',
      nearestLocation: { id: 'other', label: 'Another supplied restroom' },
    });
    await mount();
    await selectLocation(id);
    await choose('EMPTY');
    await submit();
    expect(container.textContent).toContain('Find another dispenser');
    expect(container.textContent).toContain('Another supplied restroom');
  });
  it('offers retry for directory errors and handles an empty directory', async () => {
    api.statuses.mockRejectedValueOnce(new Error('Connection failed')).mockResolvedValueOnce([]);
    await mount();
    expect(container.textContent).toContain('Locations could not be loaded');
    await act(async () => {
      await Promise.resolve();
      element('button', 'button').click();
    });
    expect(container.textContent).toContain('No locations are available yet');
  });
  it('silently drops a honeypot response without displaying a bot warning', async () => {
    api.submit.mockResolvedValue(null);
    await mount();
    await selectLocation(id);
    await choose('EMPTY');
    await act(async () => {
      await Promise.resolve();
      const input = element('#student-website', 'input');
      const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
      if (!descriptor?.set) throw new Error('Missing setter');
      descriptor.set.call(input, 'bot');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await submit();
    expect(container.textContent).toContain('Your report was saved');
    expect(container.textContent).not.toContain('bot detected');
  });
});
