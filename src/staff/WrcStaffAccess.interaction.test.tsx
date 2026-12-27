// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import {
  AuthApiError,
  createClient,
  type AuthChangeEvent,
  type Session,
} from '@supabase/supabase-js';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Database } from '../shared/database.types';
import type { DatabaseOverview } from '../shared/rpcContracts';
import type { StaffApi } from './staffApi';
import { createDemoOverview, summarizeOverview } from './demoDashboard';
import WrcStaffAccess from './WrcStaffAccess';

const api = vi.hoisted(() => ({
  overview: vi.fn<StaffApi['overview']>(),
  activity: vi.fn<StaffApi['activity']>(),
  logAction: vi.fn<StaffApi['logAction']>(),
  manage: vi.fn<StaffApi['manage']>(),
}));
vi.mock('./staffApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./staffApi')>();
  return { ...actual, staffApi: () => api };
});
const config = { url: 'https://example.supabase.co', publishableKey: 'sb_publishable_test' };
const session: Session = {
  access_token: 'test-access',
  refresh_token: 'test-refresh',
  expires_in: 3600,
  token_type: 'bearer',
  user: {
    id: '00000000-0000-4000-8000-000000000001',
    aud: 'authenticated',
    created_at: '2026-12-24T15:00:00Z',
    email: 'tester@example.invalid',
    app_metadata: {},
    user_metadata: { role: 'admin' },
  },
};
const demo = createDemoOverview('2026-12-24T15:00:00Z');
const overview: DatabaseOverview = {
  ...demo,
  currentUser: { id: session.user.id, email: 'tester@example.invalid', role: 'admin' },
  summary: summarizeOverview(demo),
};
const approved = [
  { email: 'tester@example.invalid', role: 'admin' as const, active: true, permanent: false },
  { email: 'kim@example.invalid', role: 'admin' as const, active: true, permanent: true },
  { email: 'staff@example.invalid', role: 'staff' as const, active: true, permanent: false },
];
let container: HTMLDivElement;
let root: Root;
let client: ReturnType<typeof createClient<Database>>;
let notify: ((event: AuthChangeEvent, session: Session | null) => void) | undefined;
const environment = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean };
const oldShow = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, 'showModal');
const oldClose = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, 'close');
function element<K extends keyof HTMLElementTagNameMap>(
  selector: string,
  tag: K,
): HTMLElementTagNameMap[K] {
  const found = container.querySelector<HTMLElementTagNameMap[K]>(selector);
  if (!found || found.localName !== tag) throw new Error(`Missing ${selector}`);
  return found;
}
async function mount(signedIn = false) {
  vi.spyOn(client.auth, 'getSession').mockResolvedValue(
    signedIn ? { data: { session }, error: null } : { data: { session: null }, error: null },
  );
  await act(async () => {
    await Promise.resolve();
    root.render(<WrcStaffAccess config={config} testClient={client} />);
  });
}
async function click(selector: string) {
  await act(async () => {
    await Promise.resolve();
    element(selector, 'button').click();
  });
}
async function input(selector: string, value: string) {
  await act(async () => {
    await Promise.resolve();
    const control = element(selector, 'input');
    const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
    if (!descriptor?.set) throw new Error('Missing input setter');
    descriptor.set.call(control, value);
    control.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
async function submit(selector: string) {
  await act(async () => {
    await Promise.resolve();
    element(selector, 'form').dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
  });
}
beforeAll(() => {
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
  if (oldShow) Object.defineProperty(HTMLDialogElement.prototype, 'showModal', oldShow);
  else Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal');
  if (oldClose) Object.defineProperty(HTMLDialogElement.prototype, 'close', oldClose);
  else Reflect.deleteProperty(HTMLDialogElement.prototype, 'close');
});
beforeEach(() => {
  environment.IS_REACT_ACT_ENVIRONMENT = true;
  vi.stubGlobal('requestAnimationFrame', () => 0);
  vi.clearAllMocks();
  client = createClient<Database>(config.url, config.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  vi.spyOn(client.auth, 'onAuthStateChange').mockImplementation((callback) => {
    notify = (event, next) => {
      void callback(event, next);
    };
    return {
      data: {
        subscription: {
          id: 'test-subscription',
          callback: (event, next) => {
            void callback(event, next);
          },
          unsubscribe: vi.fn(),
        },
      },
    };
  });
  api.overview.mockResolvedValue(overview);
  api.activity.mockResolvedValue([]);
  api.manage.mockResolvedValue(approved);
  api.logAction.mockResolvedValue(overview);
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => {
    await Promise.resolve();
    root.unmount();
  });
  await client.auth.stopAutoRefresh();
  container.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  delete environment.IS_REACT_ACT_ENVIRONMENT;
});

describe('protected WRC staff access', () => {
  it('shows sign-in and makes no staff data request before authentication', async () => {
    await mount();
    expect(container.textContent).toContain('Staff sign in');
    expect(api.overview).not.toHaveBeenCalled();
    expect(container.querySelector('.staff-directory')).toBeNull();
  });
  it('requests an email code for the entered address', async () => {
    const request = vi
      .spyOn(client.auth, 'signInWithOtp')
      .mockResolvedValue({ data: { user: null, session: null }, error: null });
    await mount();
    await input('#staff-email', 'tester@example.invalid');
    await submit('form');
    expect(request).toHaveBeenCalledWith({
      email: 'tester@example.invalid',
      options: { shouldCreateUser: true, emailRedirectTo: `${window.location.origin}/staff` },
    });
    expect(container.querySelector('#staff-code')).not.toBeNull();
    expect(api.overview).not.toHaveBeenCalled();
  });
  it('handles a rejected code request without opening the dashboard', async () => {
    vi.spyOn(client.auth, 'signInWithOtp').mockResolvedValue({
      data: { user: null, session: null },
      error: new AuthApiError('Denied', 400, 'signup_disabled'),
    });
    await mount();
    await input('#staff-email', 'not-approved@example.invalid');
    await submit('form');
    expect(container.textContent).toContain('The sign-in code could not be sent');
    expect(api.overview).not.toHaveBeenCalled();
  });
  it('verifies a six-digit code and then loads the database dashboard', async () => {
    vi.spyOn(client.auth, 'signInWithOtp').mockResolvedValue({
      data: { user: null, session: null },
      error: null,
    });
    const verify = vi.spyOn(client.auth, 'verifyOtp').mockImplementation(() => {
      notify?.('SIGNED_IN', session);
      return Promise.resolve({ data: { user: session.user, session }, error: null });
    });
    await mount();
    await input('#staff-email', 'tester@example.invalid');
    await submit('form');
    await input('#staff-code', '123456');
    await submit('form');
    expect(verify).toHaveBeenCalledWith({
      email: 'tester@example.invalid',
      token: '123456',
      type: 'email',
    });
    expect(api.overview).toHaveBeenCalled();
    expect(container.textContent).toContain('Connected to the reporting database.');
    expect(container.textContent).toContain('Manage staff access');
  });
  it('keeps staff data hidden if the server denies the signed-in account', async () => {
    api.overview.mockRejectedValue(new Error('Your staff access is unavailable.'));
    await mount(true);
    expect(container.textContent).toContain('Staff access is unavailable');
    expect(container.querySelector('.staff-table')).toBeNull();
    expect(
      Array.from(container.querySelectorAll('button')).some(
        (button) => button.textContent === 'Sign out',
      ),
    ).toBe(true);
  });
  it('keeps a loaded dashboard visible when the same initial session is reported twice', async () => {
    await mount(true);
    await act(async () => {
      await Promise.resolve();
      notify?.('INITIAL_SESSION', session);
    });
    expect(container.textContent).toContain('Station overview');
    expect(container.textContent).not.toContain('Loading staff reports…');
  });
  it('always offers sign-out and removes the loaded dashboard when used', async () => {
    const signOut = vi.spyOn(client.auth, 'signOut').mockResolvedValue({ error: null });
    await mount(true);
    const button = Array.from(container.querySelectorAll('button')).find(
      (item) => item.textContent === 'Sign out',
    );
    if (!button) throw new Error('Missing sign-out');
    await act(async () => {
      await Promise.resolve();
      button.click();
    });
    expect(signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(container.textContent).toContain('Staff sign in');
    expect(container.querySelector('.staff-directory')).toBeNull();
  });
  it('uses the database role instead of an editable user metadata role', async () => {
    api.overview.mockResolvedValue({
      ...overview,
      currentUser: { ...overview.currentUser, role: 'staff' },
    });
    await mount(true);
    expect(container.textContent).toContain('Station overview');
    expect(container.querySelector('#staff-manage-title')).toBeNull();
    expect(api.manage).not.toHaveBeenCalled();
  });
  it('requires confirmation before approving another staff email and sends no invitation', async () => {
    await mount(true);
    await input('#staff-add-email', 'newstaff@example.invalid');
    await submit('.staff-add-form');
    expect(element('dialog', 'dialog').textContent).toContain('newstaff@example.invalid');
    expect(api.manage).toHaveBeenCalledTimes(1);
    await click('dialog .staff-button--primary');
    expect(api.manage).toHaveBeenCalledWith('ADD', 'newstaff@example.invalid', 'staff');
    expect(container.textContent).toContain('No invitation email was sent.');
  });
  it('lets an admin cancel a staff change without calling the mutation', async () => {
    await mount(true);
    await input('#staff-add-email', 'newstaff@example.invalid');
    await submit('.staff-add-form');
    await click('dialog button:first-of-type');
    expect(container.querySelector('dialog')).toBeNull();
    expect(api.manage).toHaveBeenCalledTimes(1);
  });
  it('disables removal and demotion for the designated permanent admin', async () => {
    await mount(true);
    const row = Array.from(container.querySelectorAll('.staff-manage-table tbody tr')).find(
      (item) => item.textContent?.includes('kim@example.invalid'),
    );
    expect(row).toBeDefined();
    expect(
      Array.from(row?.querySelectorAll('button') ?? []).every((button) => button.disabled),
    ).toBe(true);
  });
  it('keeps a failed restock confirmation open and shows the error', async () => {
    api.logAction.mockRejectedValue(new Error('The database request could not be completed.'));
    await mount(true);
    await click('tr[data-station="ctc-briggs-main-womens"] .staff-button--primary');
    await submit('dialog form');
    expect(container.querySelector('#staff-action-error')?.textContent).toContain(
      'could not be completed',
    );
    expect(element('dialog', 'dialog').open).toBe(true);
  });
  it('calls the database restock request rather than applying a browser-calculated status', async () => {
    await mount(true);
    await click('tr[data-station="ctc-briggs-main-womens"] .staff-button--primary');
    await submit('dialog form');
    expect(api.logAction).toHaveBeenCalledWith({
      locationId: 'ctc-briggs-main-womens',
      kind: 'RESTOCK',
      note: '',
    });
    expect(container.querySelector('dialog')).toBeNull();
    expect(container.querySelector('.staff-success')?.textContent).toContain('Restock saved');
  });
});
