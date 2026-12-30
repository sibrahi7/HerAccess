import { describe, expect, it } from 'vitest';
import { parseProjectConfig } from './projectConfig';
const valid = {
  VITE_APP_MODE: 'database',
  VITE_SUPABASE_URL: 'https://example.supabase.co',
  VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
};
describe('explicit database configuration', () => {
  it('shows a setup error when no connection is configured', () => {
    expect(parseProjectConfig({}).mode).toBe('error');
  });
  it('accepts configured database values without a mode toggle', () => {
    expect(parseProjectConfig({ ...valid, VITE_APP_MODE: undefined }).mode).toBe('database');
  });
  it.each(['demo', 'preview', 'invalid'])('rejects retired or unknown mode %s', (mode) => {
    expect(parseProjectConfig({ ...valid, VITE_APP_MODE: mode }).mode).toBe('error');
  });
  it('accepts a project URL and a publishable key', () => {
    expect(parseProjectConfig(valid)).toEqual({
      mode: 'database',
      project: { url: 'https://example.supabase.co', publishableKey: 'sb_publishable_test' },
    });
  });
  it.each(['sb_secret_private', 'service_role', 'eyJhbGciOiJIUzI1NiJ9', ''])(
    'rejects a non-publishable key: %s',
    (key) => {
      expect(parseProjectConfig({ ...valid, VITE_SUPABASE_PUBLISHABLE_KEY: key }).mode).toBe(
        'error',
      );
    },
  );
  it.each([
    'http://example.supabase.co',
    'https://example.com',
    'https://name:password@example.supabase.co',
    'https://example.supabase.co/rest/v1',
    'javascript:alert(1)',
  ])('rejects an unsafe project URL: %s', (url) => {
    expect(parseProjectConfig({ ...valid, VITE_SUPABASE_URL: url }).mode).toBe('error');
  });
  it('allows the standard local development API', () => {
    expect(parseProjectConfig({ ...valid, VITE_SUPABASE_URL: 'http://127.0.0.1:54321' }).mode).toBe(
      'database',
    );
  });
  it('fails clearly instead of falling back to a fake success when database mode is incomplete', () => {
    expect(parseProjectConfig({ VITE_APP_MODE: 'database' }).mode).toBe('error');
  });
});
