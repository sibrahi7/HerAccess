import type { ReactNode, SubmitEvent } from 'react';
import {
  MAX_NOTE_LENGTH,
  REPORT_OPTIONS,
  type ReportDraft,
  type ReportErrors,
  type ReportKind,
} from './reportDraft';
import { REPORT_LOCATIONS, type ReportableLocation } from './locations';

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
  locations?: readonly ReportableLocation[];
  submitLabel?: string;
  submitting?: boolean;
  statusInfo?: ReactNode;
  trap?: string;
  onTrapChange?: (value: string) => void;
};

export function StudentReportForm({
  draft,
  errors,
  onLocationChange,
  onKindChange,
  onNoteChange,
  onSubmit,
  locations = REPORT_LOCATIONS,
  submitLabel = 'Submit report',
  submitting = false,
  statusInfo,
  trap = '',
  onTrapChange,
}: StudentReportFormProps) {
  return (
    <form className="student-form" noValidate onSubmit={onSubmit}>
      <div className="student-field">
        <label htmlFor="student-location">Location</label>
        <select
          id="student-location"
          className="student-select"
          required
          disabled={submitting}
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
          {[
            ...new Map(
              locations.map((location) => [
                location.buildingId,
                { id: location.buildingId, name: location.buildingName },
              ]),
            ).values(),
          ]
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((building) => (
              <optgroup key={building.id} label={building.name}>
                {locations
                  .filter((location) => location.buildingId === building.id)
                  .map((location) => (
                    <option key={location.id} value={location.id}>
                      {location.label}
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
            {locations.find((location) => location.id === draft.locationId)?.label}
          </p>
        )}
        {errors.location && (
          <p className="student-error" id="student-location-error" role="alert">
            {errors.location}
          </p>
        )}
      </div>

      {statusInfo}
      {onTrapChange && (
        <div className="student-trap" aria-hidden="true">
          <label htmlFor="student-website">Leave this field blank</label>
          <input
            id="student-website"
            name="website"
            type="text"
            autoComplete="off"
            tabIndex={-1}
            value={trap}
            onChange={(event) => {
              onTrapChange(event.target.value);
            }}
          />
        </div>
      )}
      <fieldset
        className="student-choices"
        disabled={submitting}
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
            disabled={submitting}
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
        <button className="student-primary-button" type="submit" disabled={submitting}>
          {submitLabel}
        </button>
        <p className="student-privacy">No name, email, or sign-in required.</p>
      </div>
    </form>
  );
}

export function StudentHeader() {
  return (
    <header className="student-header">
      <div className="student-header-inner">
        <span className="student-university">Eastern Michigan University</span>
        <span className="student-program">Changing the Cycle</span>
        <a className="student-back-link" href="https://www.emich.edu/changing-the-cycle/index.php">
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
  );
}
