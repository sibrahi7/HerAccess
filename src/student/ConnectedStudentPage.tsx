import { useEffect, useState, type SubmitEvent } from 'react';
import type { ProjectConfig } from '../shared/projectConfig';
import type { PublicStatus } from '../shared/rpcContracts';
import {
  draftForLocation,
  getQrSelection,
  prepareReportPreview,
  selectReportKind,
  type ReportDraft,
  type ReportErrors,
} from './reportDraft';
import {
  cooldownRemaining,
  publicApi,
  rememberReport,
  restockWording,
  type PublicApi,
} from './publicApi';
import { StudentHeader, StudentReportForm } from './StudentReportForm';

const LABELS = {
  EMPTY: 'Reported empty',
  LOW: 'Reported running low',
  AVAILABLE: 'Products available',
  UNKNOWN: 'No report data',
} as const;
function StatusCard({ status }: Readonly<{ status: PublicStatus }>) {
  return (
    <section className="student-status-card" aria-label="Dispenser status">
      <span
        className={`student-stock-badge student-stock-badge--${status.stockStatus.toLowerCase()}`}
      >
        {LABELS[status.stockStatus]}
      </span>
      {status.hasOpenIssue && (
        <span className="student-stock-badge student-stock-badge--issue">
          Technical issue reported
        </span>
      )}
      <p className="student-hint">
        {restockWording(status.lastRestockedAt, new Date().toISOString())}
      </p>
      {(status.stockStatus === 'EMPTY' || status.stockStatus === 'LOW' || status.hasOpenIssue) && (
        <div className="student-nearest">
          <h2>Find another dispenser</h2>
          {status.nearestLocation ? (
            <p>{status.nearestLocation.label}</p>
          ) : (
            <p>
              No available alternative is confirmed.{' '}
              <a href="https://www.emich.edu/changing-the-cycle/index.php">
                Visit Changing the Cycle for WRC resources.
              </a>
            </p>
          )}
        </div>
      )}
    </section>
  );
}
export default function ConnectedStudentPage({
  config,
  initialSearch,
  source,
}: Readonly<{ config: ProjectConfig; initialSearch?: string; source?: PublicApi }>) {
  const [api] = useState(() => source ?? publicApi(config));
  const [statuses, setStatuses] = useState<readonly PublicStatus[] | null>(null);
  const [draft, setDraft] = useState<ReportDraft>(draftForLocation());
  const [errors, setErrors] = useState<ReportErrors>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<PublicStatus | null>(null);
  const [trap, setTrap] = useState('');
  const [qrMessage, setQrMessage] = useState('');
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let active = true;
    void api
      .statuses()
      .then((rows) => {
        if (!active) return;
        setStatuses(rows);
        setError('');
        const selection = getQrSelection(initialSearch ?? window.location.search, rows);
        setDraft(draftForLocation(selection.locationId));
        setQrMessage(
          selection.hasUnknownLocation
            ? 'This QR location is not recognized. Please choose a listed location.'
            : selection.locationId
              ? 'Location selected from the QR code. You can change it below.'
              : '',
        );
      })
      .catch((e: unknown) => {
        if (active) setError(e instanceof Error ? e.message : 'Locations could not be loaded.');
      });
    return () => {
      active = false;
    };
  }, [api, initialSearch, reload]);
  const selected = statuses?.find((item) => item.id === draft.locationId);
  function locationChange(id: string) {
    setDraft(draftForLocation(id));
    setErrors({});
    setError('');
    setQrMessage('');
    const url = new URL(window.location.href);
    url.searchParams.delete('location');
    if (id) url.searchParams.set('location', id);
    window.history.replaceState(window.history.state, '', url);
  }
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !statuses) return;
    const checked = prepareReportPreview(draft, statuses);
    if (!checked.ok) {
      setErrors(checked.errors);
      const form = event.currentTarget;
      requestAnimationFrame(() => {
        form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      });
      return;
    }
    let remaining = 0;
    try {
      remaining = cooldownRemaining(draft.locationId, Date.now(), window.localStorage);
    } catch {
      /* Browser storage can be unavailable. */
    }
    if (remaining > 0) {
      setError(
        'You recently reported this location. Please wait 10 minutes before reporting it again.',
      );
      return;
    }
    setBusy(true);
    setError('');
    setErrors({});
    try {
      const result = await api.submit(checked.preview, trap);
      if (result) {
        setStatuses(
          (current) => current?.map((item) => (item.id === result.id ? result : item)) ?? [result],
        );
        setSaved(result);
        try {
          rememberReport(result.id, Date.now(), window.localStorage);
        } catch {
          /* The server cap still applies without browser storage. */
        }
        requestAnimationFrame(() => {
          document.getElementById('student-saved-title')?.focus();
        });
      } else if (trap && selected) {
        // The honeypot is silently dropped; never show a bot-detection response.
        setSaved(selected);
      } else {
        setError('The report could not be confirmed. Please reload and try again.');
      }
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Your report could not be confirmed. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="student-page">
      <StudentHeader />
      <main className="student-main">
        <p className="student-preview-notice">
          Reports are saved for review by WRC staff. No sign-in is needed.
        </p>
        {statuses === null ? (
          <section className="student-report-preview">
            {error ? (
              <>
                <h1>Locations could not be loaded</h1>
                <p className="student-error" role="alert">
                  {error}
                </p>
                <button
                  className="student-primary-button"
                  type="button"
                  onClick={() => {
                    setError('');
                    setReload(reload + 1);
                  }}
                >
                  Try again
                </button>
              </>
            ) : (
              <p role="status">Loading locations…</p>
            )}
          </section>
        ) : statuses.length === 0 ? (
          <section className="student-report-preview">
            <h1>No locations are available yet</h1>
            <p>Check Changing the Cycle for WRC resources.</p>
          </section>
        ) : saved ? (
          <section className="student-report-preview">
            <h1 id="student-saved-title" tabIndex={-1}>
              Your report was saved
            </h1>
            <p className="student-description">{saved.label}</p>
            <StatusCard status={saved} />
            <button
              className="student-primary-button"
              type="button"
              onClick={() => {
                setSaved(null);
                setDraft(draftForLocation(saved.id));
              }}
            >
              Back to locations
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
            {qrMessage && (
              <p className="student-qr-message" role="status">
                {qrMessage}
              </p>
            )}
            {error && (
              <p className="student-error" role="alert">
                {error}
              </p>
            )}
            <StudentReportForm
              draft={draft}
              errors={errors}
              locations={statuses}
              submitting={busy}
              submitLabel={busy ? 'Saving report…' : 'Submit report'}
              trap={trap}
              onTrapChange={setTrap}
              onLocationChange={locationChange}
              onKindChange={(kind) => {
                setDraft((current) => selectReportKind(current, kind));
                setErrors({});
              }}
              onNoteChange={(note) => {
                setDraft((current) => ({ ...current, note }));
                setErrors({});
              }}
              onSubmit={(event) => {
                void submit(event);
              }}
              statusInfo={selected ? <StatusCard status={selected} /> : null}
            />
          </>
        )}
      </main>
    </div>
  );
}
