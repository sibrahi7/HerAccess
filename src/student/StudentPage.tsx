import { useState, type SubmitEvent } from 'react';
import {
  MAX_NOTE_LENGTH,
  REPORT_OPTIONS,
  draftForLocation,
  getQrSelection,
  getLocationUrl,
  prepareReportPreview,
  selectReportKind,
  type ReportDraft,
  type ReportErrors,
  type ReportKind,
  type ReportPreview,
} from './reportDraft';
import './StudentPage.css';
import { LOCATION_DIRECTORY, REPORT_LOCATIONS } from './locations';

function DispenserIcon({ kind }: { kind: ReportKind }) {
  return (
    <svg
      className={`student-option-icon student-option-icon--${kind.toLowerCase()}`}
      width="28"
      height="28"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="4" y="3.5" width="16" height="17" rx="2.5" />
      {kind === 'EMPTY' && <path d="M8 17h8" strokeDasharray="2 2" />}
      {kind === 'LOW' && (
        <rect x="7.5" y="15" width="9" height="2.5" rx="1" fill="currentColor" stroke="none" />
      )}
      {kind === 'ISSUE' && (
        <>
          <path d="M12 7.5v5" />
          <circle cx="12" cy="16" r="1" fill="currentColor" stroke="none" />
        </>
      )}
    </svg>
  );
}

type StudentReportFormProps = {
  draft: ReportDraft;
  errors: ReportErrors;
  onLocationChange: (locationId: string) => void;
  onKindChange: (kind: ReportKind) => void;
  onNoteChange: (note: string) => void;
  onSubmit: (event: SubmitEvent<HTMLFormElement>) => void;
};

export function StudentReportForm({
  draft,
  errors,
  onLocationChange,
  onKindChange,
  onNoteChange,
  onSubmit,
}: StudentReportFormProps) {
  return (
    <form className="student-form" noValidate onSubmit={onSubmit}>
      <div className="student-field">
        <label htmlFor="student-location">Location</label>
        <select
          id="student-location"
          className="student-select"
          required
          value={draft.locationId}
          onChange={(event) => {
            onLocationChange(event.currentTarget.value);
          }}
          aria-invalid={Boolean(errors.location)}
          aria-describedby={
            errors.location
              ? 'student-location-hint student-location-error'
              : 'student-location-hint'
          }
        >
          <option value="">Select a location</option>
          {LOCATION_DIRECTORY.map((building) => (
            <optgroup key={building.id} label={building.name}>
              {REPORT_LOCATIONS.filter((location) => location.buildingId === building.id).map(
                (location) => (
                  <option key={location.id} value={location.id}>
                    {location.label}
                  </option>
                ),
              )}
              {building.pending.map((pending) => (
                <option
                  key={pending.description}
                  value={`pending:${building.id}:${pending.description}`}
                  disabled
                >
                  {building.name} — {pending.description} (room details needed)
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <p className="student-hint" id="student-location-hint">
          Choose the building and exact supply point. A location QR code selects it for you.
        </p>
        {draft.locationId && (
          <p className="student-qr-message" role="status">
            {REPORT_LOCATIONS.find((location) => location.id === draft.locationId)?.label}
          </p>
        )}
        {errors.location && (
          <p className="student-error" id="student-location-error" role="alert">
            {errors.location}
          </p>
        )}
      </div>

      <fieldset
        className="student-choices"
        aria-describedby={errors.kind ? 'student-kind-error' : undefined}
      >
        <legend>What needs attention?</legend>
        <div className="student-option-list">
          {REPORT_OPTIONS.map((option) => (
            <label
              key={option.kind}
              className={`student-option${draft.kind === option.kind ? ' is-selected' : ''}`}
            >
              <input
                type="radio"
                name="report-kind"
                value={option.kind}
                checked={draft.kind === option.kind}
                required
                onChange={() => {
                  onKindChange(option.kind);
                }}
                aria-invalid={Boolean(errors.kind)}
                aria-describedby={errors.kind ? 'student-kind-error' : undefined}
              />
              <DispenserIcon kind={option.kind} />
              <span className="student-option-copy">
                <span className="student-option-title">{option.label}</span>
                <span className="student-option-description">{option.description}</span>
              </span>
            </label>
          ))}
        </div>
        {errors.kind && (
          <p className="student-error" id="student-kind-error" role="alert">
            {errors.kind}
          </p>
        )}
      </fieldset>

      {draft.kind === 'ISSUE' && (
        <div className="student-field student-note-field">
          <label htmlFor="student-issue-note">Tell WRC staff what is wrong (optional)</label>
          <textarea
            id="student-issue-note"
            rows={4}
            maxLength={MAX_NOTE_LENGTH}
            value={draft.note}
            onChange={(event) => {
              onNoteChange(event.currentTarget.value);
            }}
            placeholder="For example, the dispenser is jammed or the handle is broken."
            aria-invalid={Boolean(errors.note)}
            aria-describedby={
              errors.note ? 'student-note-hint student-note-error' : 'student-note-hint'
            }
          />
          <p className="student-hint" id="student-note-hint">
            Describe the dispenser only; please leave out personal information. Up to{' '}
            {MAX_NOTE_LENGTH} characters.
          </p>
          {errors.note && (
            <p className="student-error" id="student-note-error" role="alert">
              {errors.note}
            </p>
          )}
        </div>
      )}

      <div className="student-submit-area">
        <button className="student-primary-button" type="submit">
          Preview report
        </button>
        <p className="student-privacy">No name, email, or sign-in required.</p>
      </div>
    </form>
  );
}

type StudentPageProps = { initialSearch?: string };

// Step 1 is a local preview. No reports, stock changes, or emails are sent here.
export function StudentPage({ initialSearch }: StudentPageProps = {}) {
  const [qrSelection] = useState(() =>
    getQrSelection(initialSearch ?? (typeof window === 'undefined' ? '' : window.location.search)),
  );
  const [draft, setDraft] = useState<ReportDraft>(() => draftForLocation(qrSelection.locationId));
  const [errors, setErrors] = useState<ReportErrors>({});
  const [preview, setPreview] = useState<ReportPreview | null>(null);
  const [showQrMessage, setShowQrMessage] = useState(
    qrSelection.hasUnknownLocation || Boolean(qrSelection.locationId),
  );

  function handleLocationChange(locationId: string) {
    if (locationId && !REPORT_LOCATIONS.some((location) => location.id === locationId)) return;
    setDraft(draftForLocation(locationId));
    setErrors({});
    setPreview(null);
    setShowQrMessage(false);
    if (typeof window !== 'undefined') {
      const url = locationId
        ? getLocationUrl(locationId, window.location.href)
        : new URL('/', window.location.href).toString();
      window.history.replaceState(window.history.state, '', url);
    }
  }

  function handleKindChange(kind: ReportKind) {
    setDraft((current) => selectReportKind(current, kind));
    setErrors({});
    setPreview(null);
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = prepareReportPreview(draft);
    if (!result.ok) {
      setErrors(result.errors);
      const form = event.currentTarget;
      requestAnimationFrame(() =>
        form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
      );
      return;
    }
    setErrors({});
    setPreview(result.preview);
    requestAnimationFrame(() => document.getElementById('student-preview-title')?.focus());
  }

  return (
    <div className="student-page">
      <header className="student-header">
        <div className="student-header-inner">
          <span className="student-university">Eastern Michigan University</span>
          <span className="student-program">Changing the Cycle</span>
          <a
            className="student-back-link"
            href="https://www.emich.edu/changing-the-cycle/index.php"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              aria-hidden="true"
            >
              <path d="m15 18-6-6 6-6" />
            </svg>
            Back to Changing the Cycle
          </a>
        </div>
      </header>

      <main className="student-main">
        <p className="student-preview-notice">
          <strong>Preview.</strong> No reports are sent to WRC yet.
        </p>
        {preview ? (
          <section className="student-report-preview" aria-labelledby="student-preview-title">
            <h1 id="student-preview-title" tabIndex={-1}>
              Your report preview
            </h1>
            <p className="student-description">
              Check the information below. This is a preview, and WRC has not received a request.
            </p>
            <dl className="student-preview-details">
              <div>
                <dt>Location</dt>
                <dd>{preview.locationLabel}</dd>
              </div>
              <div>
                <dt>Report</dt>
                <dd>{preview.reportLabel}</dd>
              </div>
              {preview.note && (
                <div>
                  <dt>Problem note</dt>
                  <dd>{preview.note}</dd>
                </div>
              )}
            </dl>
            <button
              className="student-primary-button"
              type="button"
              onClick={() => {
                setPreview(null);
              }}
            >
              Back to report
            </button>
          </section>
        ) : (
          <>
            <div className="student-intro">
              <h1>Report a dispenser</h1>
              <p className="student-description">
                Let WRC staff know which period-product dispensers need refilling or repair. No
                sign-in needed.
              </p>
            </div>
            {showQrMessage && (
              <p
                className="student-qr-message"
                role={qrSelection.hasUnknownLocation ? 'alert' : 'status'}
              >
                {qrSelection.hasUnknownLocation
                  ? 'This QR location is not recognized. Please choose a listed location below.'
                  : 'Location selected from the QR code. You can change it below.'}
              </p>
            )}
            <StudentReportForm
              draft={draft}
              errors={errors}
              onLocationChange={handleLocationChange}
              onKindChange={handleKindChange}
              onNoteChange={(note) => {
                setDraft((current) => ({ ...current, note }));
                setErrors({});
              }}
              onSubmit={handleSubmit}
            />
          </>
        )}
        <p className="student-prototype-caption">
          Locations from Changing the Cycle. Entries marked “room details needed” cannot be selected
          until clarified.
        </p>
      </main>
    </div>
  );
}
