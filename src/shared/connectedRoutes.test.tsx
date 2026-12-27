import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import StaffPage from '../staff/StaffPage';
import { StudentPage } from '../student/StudentPage';

afterEach(() => vi.unstubAllEnvs());
describe('database-only route setup', () => {
  it('does not open the sample staff dashboard when configuration is missing', () => {
    vi.stubEnv('VITE_APP_MODE', '');
    vi.stubEnv('VITE_SUPABASE_URL', '');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', '');
    const html = renderToStaticMarkup(<StaffPage />);
    expect(html).toContain('Staff connection needs setup');
    expect(html).not.toContain('Demo only');
    expect(html).not.toContain('Station overview');
  });
  it('rejects the retired demo setting on both routes', () => {
    vi.stubEnv('VITE_APP_MODE', 'demo');
    const staff = renderToStaticMarkup(<StaffPage />);
    const student = renderToStaticMarkup(<StudentPage />);
    expect(staff).toContain('Sample mode is no longer available');
    expect(student).toContain('Sample mode is no longer available');
    expect(staff).not.toContain('Demo access');
    expect(student).not.toContain('Preview report');
  });
});
