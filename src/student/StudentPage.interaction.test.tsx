// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StudentPage } from './StudentPage';
import { REPORT_LOCATIONS } from './locations';
import type { PublicApi } from './publicApi';
const api = vi.hoisted(() => ({
  statuses: vi.fn<PublicApi['statuses']>(),
  submit: vi.fn<PublicApi['submit']>(),
}));
vi.mock('./publicApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./publicApi')>()),
  publicApi: () => api,
}));
const statuses = REPORT_LOCATIONS.map((location) => ({
  ...location,
  stockStatus: 'UNKNOWN' as const,
  lastRestockedAt: null,
  hasOpenIssue: false,
  nearestLocation: null,
}));

let container: HTMLDivElement;
let root: Root;
const environment = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean };

function element<K extends keyof HTMLElementTagNameMap>(
  selector: string,
  tag: K,
): HTMLElementTagNameMap[K] {
  const found = container.querySelector<HTMLElementTagNameMap[K]>(selector);
  if (!found || found.localName !== tag) throw new Error(`Missing test element: ${selector}`);
  return found;
}

async function mount(search = '') {
  window.history.replaceState({}, '', `/${search}`);
  await act(async () => {
    await Promise.resolve();
    root.render(<StudentPage />);
  });
}

async function selectLocation(locationId: string) {
  await act(async () => {
    await Promise.resolve();
    const select = element('#student-location', 'select');
    select.value = locationId;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

async function chooseReport(kind: string) {
  await act(async () => {
    await Promise.resolve();
    element(`input[value="${kind}"]`, 'input').click();
  });
}

async function enterNote(note: string) {
  await act(async () => {
    await Promise.resolve();
    const textarea = element('#student-issue-note', 'textarea');
    textarea.setRangeText(note, 0, textarea.value.length, 'end');
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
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
  vi.stubEnv('VITE_APP_MODE', 'database');
  vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test');
  vi.clearAllMocks();
  api.statuses.mockResolvedValue(statuses);
  api.submit.mockImplementation((report) => {
    const location = statuses.find((item) => item.id === report.locationId);
    if (!location) throw new Error('Missing test location');
    return Promise.resolve({ ...location, stockStatus: 'EMPTY' });
  });
  window.localStorage.clear();
  vi.stubGlobal('requestAnimationFrame', () => 0);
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
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  delete environment.IS_REACT_ACT_ENVIRONMENT;
});

describe('real location dropdown and QR interaction', () => {
  it('shows named WRC locations as selectable options', async () => {
    await mount();
    const options = Array.from(element('#student-location', 'select').options);
    expect(options.some((option) => !option.disabled && option.text.includes('Downing Hall'))).toBe(
      true,
    );
    expect(
      options.some((option) => !option.disabled && option.text.includes('Halle Library')),
    ).toBe(true);
    expect(options.some((option) => option.text.includes('Building A (placeholder)'))).toBe(false);
  });

  it('changes the selected location and its shareable QR URL', async () => {
    await mount();
    await selectLocation('ctc-halle-ground-womens-g07a');
    expect(element('#student-location', 'select').value).toBe('ctc-halle-ground-womens-g07a');
    expect(window.location.search).toBe('?location=ctc-halle-ground-womens-g07a');
    expect(container.textContent).toContain('G07A Lab');
  });

  it('opens a QR link with the correct Student Center floor selected', async () => {
    await mount('?location=ctc-student-center-f2-gn');
    expect(element('#student-location', 'select').value).toBe('ctc-student-center-f2-gn');
    expect(container.textContent).toContain('Location selected from the QR code.');
  });

  it('leaves unknown QR identifiers unselected and explains the problem', async () => {
    await mount('?location=unknown');
    expect(element('#student-location', 'select').value).toBe('');
    expect(container.textContent).toContain('This QR location is not recognized.');
  });

  it('shows only individually reportable database locations', async () => {
    await mount();
    const options = Array.from(element('#student-location', 'select').options);
    expect(options.some((option) => option.text.includes('Boone Hall'))).toBe(false);
    expect(options.some((option) => option.text.includes('room details needed'))).toBe(false);
  });

  it('sends the problem note to the database request and confirms the saved report', async () => {
    await mount();
    await selectLocation('ctc-downing-f1-gn');
    await chooseReport('ISSUE');
    await enterNote('The handle is stuck.');
    await submit();
    expect(container.textContent).toContain('Your report was saved');
    expect(container.textContent).toContain('Downing Hall');
    expect(api.submit).toHaveBeenCalledWith(
      expect.objectContaining({ note: 'The handle is stuck.', kind: 'ISSUE' }),
      '',
    );
    expect(container.textContent).not.toContain('Preview report');
  });

  it('clears a technical note when switching to a stock report', async () => {
    await mount();
    await chooseReport('ISSUE');
    await enterNote('Jammed');
    await chooseReport('LOW');
    expect(container.querySelector('#student-issue-note')).toBeNull();
    await chooseReport('ISSUE');
    expect(element('#student-issue-note', 'textarea').value).toBe('');
  });

  it('resets the report choice when a different location is chosen', async () => {
    await mount();
    await selectLocation('ctc-downing-f1-gn');
    await chooseReport('EMPTY');
    await selectLocation('ctc-halle-ground-womens-g07a');
    expect(element('input[value="EMPTY"]', 'input').checked).toBe(false);
    await submit();
    expect(container.textContent).toContain('Choose Empty, Running low, or Needs attention.');
  });
});
