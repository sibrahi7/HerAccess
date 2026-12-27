import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { StudentPage, StudentReportForm } from './StudentPage';
import {
  MAX_NOTE_LENGTH,
  draftForLocation,
  getQrSelection,
  prepareReportPreview,
  selectReportKind,
  type ReportDraft,
  type ReportErrors,
  type ReportKind,
} from './reportDraft';

const emptyDraft = draftForLocation('ctc-downing-f1-gn');
const noAction = () => undefined;
afterEach(() => vi.unstubAllEnvs());

function renderForm(draft: ReportDraft, errors: ReportErrors = {}) {
  return renderToStaticMarkup(
    <StudentReportForm
      draft={draft}
      errors={errors}
      onLocationChange={noAction}
      onKindChange={noAction}
      onNoteChange={noAction}
      onSubmit={noAction}
    />,
  );
}

describe('QR location selection', () => {
  it('preselects a location only when its identifier is in the directory', () => {
    expect(getQrSelection('?location=ctc-downing-f1-gn')).toEqual({
      locationId: 'ctc-downing-f1-gn',
      hasUnknownLocation: false,
    });
  });
  it('does not invent a location from an unknown QR identifier', () => {
    expect(getQrSelection('?location=not-a-real-location')).toEqual({
      locationId: '',
      hasUnknownLocation: true,
    });
  });
  it('leaves website visitors free to select a location', () => {
    expect(getQrSelection('')).toEqual({ locationId: '', hasUnknownLocation: false });
  });
});

describe('report drafts', () => {
  it('requires both a known location and a report choice', () => {
    const result = prepareReportPreview(draftForLocation());
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.location).toBeDefined();
      expect(result.errors.kind).toBeDefined();
    }
  });
  it('rejects an unknown location even if a report choice is valid', () => {
    expect(prepareReportPreview({ locationId: 'unknown', kind: 'EMPTY', note: '' }).ok).toBe(false);
  });
  it.each<ReportKind>(['EMPTY', 'LOW', 'ISSUE'])('accepts the %s report choice', (kind) => {
    const result = prepareReportPreview({ ...emptyDraft, kind });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.preview.kind).toBe(kind);
  });
  it('keeps a trimmed technical note for WRC', () => {
    const result = prepareReportPreview({
      ...emptyDraft,
      kind: 'ISSUE',
      note: '  The handle is stuck.  ',
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.preview.note).toBe('The handle is stuck.');
  });
  it('does not require a technical note', () => {
    const result = prepareReportPreview({ ...emptyDraft, kind: 'ISSUE', note: '  ' });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.preview).not.toHaveProperty('note');
  });
  it('rejects an oversized technical note', () => {
    const result = prepareReportPreview({
      ...emptyDraft,
      kind: 'ISSUE',
      note: 'x'.repeat(MAX_NOTE_LENGTH + 1),
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.note).toBeDefined();
  });
  it('accepts a note at the stated length limit', () => {
    expect(
      prepareReportPreview({ ...emptyDraft, kind: 'ISSUE', note: 'x'.repeat(MAX_NOTE_LENGTH) }).ok,
    ).toBe(true);
  });
  it.each<ReportKind>(['EMPTY', 'LOW'])(
    'keeps a stale technical note out of a %s report',
    (kind) => {
      const result = prepareReportPreview({
        ...emptyDraft,
        kind,
        note: 'A previous technical issue.',
      });
      expect(result.ok).toBe(true);
      if (result.ok) expect(result.preview).not.toHaveProperty('note');
    },
  );
  it('clears the hidden note when the student switches to a stock report', () => {
    expect(selectReportKind({ ...emptyDraft, kind: 'ISSUE', note: 'Jammed' }, 'LOW')).toEqual({
      ...emptyDraft,
      kind: 'LOW',
      note: '',
    });
  });
  it('starts a fresh draft when a different location is selected', () => {
    expect(draftForLocation('ctc-halle-ground-womens-g07a')).toEqual({
      locationId: 'ctc-halle-ground-womens-g07a',
      kind: '',
      note: '',
    });
  });
});

describe('student form presentation', () => {
  it('offers the three updated choices and removes Stocked', () => {
    const html = renderForm(emptyDraft);
    expect(html).toContain('Empty');
    expect(html).toContain('Running low');
    expect(html).toContain('Needs attention');
    expect(html).not.toContain('Stocked');
  });
  it.each<ReportKind>(['EMPTY', 'LOW'])('hides the note field for %s', (kind) => {
    expect(renderForm({ ...emptyDraft, kind })).not.toContain('id="student-issue-note"');
  });
  it('shows a labelled note field for technical issues', () => {
    const html = renderForm({ ...emptyDraft, kind: 'ISSUE' });
    expect(html).toContain('id="student-issue-note"');
    expect(html).toContain('Tell WRC staff what is wrong (optional)');
  });
  it('renders notes as text, never as executable markup', () => {
    const html = renderForm({ ...emptyDraft, kind: 'ISSUE', note: '<script>bad()</script>' });
    expect(html).toContain('&lt;script&gt;bad()&lt;/script&gt;');
    expect(html).not.toContain('<script>bad()</script>');
  });
  it('associates visible validation errors with the form controls', () => {
    const html = renderForm(draftForLocation(), {
      location: 'Choose a location.',
      kind: 'Choose a report.',
    });
    expect(html).toContain('id="student-location-error" role="alert"');
    expect(html).toContain('id="student-kind-error" role="alert"');
    expect(html).toContain('aria-invalid="true"');
  });
  it('shows setup failure instead of a preview when the database is missing', () => {
    vi.stubEnv('VITE_SUPABASE_URL', '');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', '');
    const html = renderToStaticMarkup(<StudentPage />);
    expect(html).toContain('Reporting connection needs setup');
    expect(html).not.toContain('Preview report');
  });
  it('does not revive sample reporting when the old demo setting is present', () => {
    vi.stubEnv('VITE_APP_MODE', 'demo');
    expect(renderToStaticMarkup(<StudentPage />)).toContain('Sample mode is no longer available');
  });
  it('waits for the database instead of rendering a static directory during loading', () => {
    vi.stubEnv('VITE_APP_MODE', 'database');
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test');
    const html = renderToStaticMarkup(<StudentPage initialSearch="?location=ctc-downing-f1-gn" />);
    expect(html).toContain('Loading locations');
    expect(html).not.toContain('<option');
  });
});
