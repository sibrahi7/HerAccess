import { useEffect, useRef, useState } from 'react';
import { LOCATION_DIRECTORY, PENDING_LOCATION_COUNT } from '../student/locations';
import {
  activityDescription,
  applyDemoAction,
  createDemoOverview,
  filterStations,
  formatStaffTime,
  recentActivity,
  STAFF_NOTE_LIMIT,
  summarizeOverview,
} from './demoDashboard';
import {
  isStationFilter,
  STATUS_FILTERS,
  type StaffActionKind,
  type StaffActivity,
  type StaffOverview,
  type StaffStation,
  type StationFilter,
  type StockStatus,
} from './staffTypes';
import './StaffPage.css';

type DemoLoad = Readonly<{ ok: true; overview: StaffOverview }> | Readonly<{ ok: false }>;
type PendingAction = Readonly<{ station: StaffStation; kind: StaffActionKind }>;

function loadDemo(at: string): DemoLoad {
  try {
    return { ok: true, overview: createDemoOverview(at) };
  } catch {
    return { ok: false };
  }
}

const STOCK_LABELS: Record<StockStatus, string> = {
  EMPTY: 'Reported empty',
  LOW: 'Reported running low',
  AVAILABLE: 'Products available',
  UNKNOWN: 'No report data',
};

function StockBadge({ status }: Readonly<{ status: StockStatus }>) {
  return (
    <span className={`staff-badge staff-badge--${status.toLowerCase()}`}>
      {STOCK_LABELS[status]}
    </span>
  );
}

function ActivityEntry({ event }: Readonly<{ event: StaffActivity }>) {
  const studentReport = event.kind.startsWith('REPORT_');
  return (
    <>
      <span
        className={`staff-badge ${studentReport ? 'staff-badge--student' : 'staff-badge--confirmed'}`}
      >
        {studentReport ? 'Student report' : 'Staff confirmed'}
      </span>
      <p className="staff-activity-action">{activityDescription(event.kind)}</p>
      <p className="staff-small staff-muted">
        <time dateTime={event.at}>{formatStaffTime(event.at)}</time>
        <br />
        {event.actor}
      </p>
      {event.note && <p className="staff-note">{event.note}</p>}
    </>
  );
}

function ConfirmationDialog({
  pending,
  onCancel,
  onConfirm,
}: Readonly<{
  pending: PendingAction;
  onCancel: () => void;
  onConfirm: (note: string) => string | null;
}>) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const restocking = pending.kind === 'RESTOCK';
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);
  return (
    <dialog
      ref={dialogRef}
      className="staff-dialog"
      aria-labelledby="staff-dialog-title"
      aria-describedby="staff-dialog-description"
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
    >
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          setError(onConfirm(note));
        }}
      >
        <p className="staff-eyebrow">Demo action</p>
        <h2 id="staff-dialog-title">
          {restocking ? 'Mark station restocked?' : 'Mark technical issue resolved?'}
        </h2>
        <p className="staff-dialog-location">{pending.station.location.label}</p>
        <p id="staff-dialog-description" className="staff-muted">
          {restocking
            ? 'This updates the sample stock status and resets the report count. Any open technical issue stays open.'
            : 'This closes the sample technical issue. The stock status and last restock stay as they are.'}
        </p>
        <label className="staff-label" htmlFor="staff-action-note">
          Staff note (optional)
        </label>
        <textarea
          id="staff-action-note"
          className="staff-input"
          rows={3}
          maxLength={STAFF_NOTE_LIMIT}
          value={note}
          aria-describedby={`staff-note-help${error ? ' staff-action-error' : ''}`}
          aria-invalid={error ? true : undefined}
          onChange={(event) => {
            setNote(event.target.value);
            setError(null);
          }}
        />
        <p id="staff-note-help" className="staff-small staff-muted">
          Staff only when connected. Up to 500 characters. The demo records the current time; no
          backdating.
        </p>
        {error && (
          <p id="staff-action-error" className="staff-error" role="alert">
            {error}
          </p>
        )}
        <p className="staff-small staff-muted">
          Changes last until you refresh. Nothing is saved or sent to WRC.
        </p>
        <div className="staff-dialog-actions">
          <button type="button" className="staff-button" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className="staff-button staff-button--primary">
            {restocking ? 'Confirm restock (demo)' : 'Confirm resolution (demo)'}
          </button>
        </div>
      </form>
    </dialog>
  );
}

function StationRow({
  station,
  historyOpen,
  onHistory,
  onAction,
}: Readonly<{
  station: StaffStation;
  historyOpen: boolean;
  onHistory: () => void;
  onAction: (kind: StaffActionKind) => void;
}>) {
  const historyId = `staff-history-${station.location.id}`;
  return (
    <>
      <tr data-station={station.location.id}>
        <th scope="row">
          <strong>{station.location.buildingName}</strong>
          <span className="staff-small staff-muted staff-block">{station.location.region}</span>
        </th>
        <td>{station.location.floor ?? 'Not listed'}</td>
        <td>
          <span>{station.location.description}</span>
          <span className="staff-small staff-muted staff-block">
            {station.location.fixture === 'basket'
              ? 'Basket'
              : station.location.fixture === 'dispenser'
                ? 'Dispenser'
                : 'Supply point'}
          </span>
        </td>
        <td>
          <div className="staff-status-stack">
            <StockBadge status={station.stockStatus} />
            {station.openIssue && (
              <span className="staff-badge staff-badge--issue">Technical issue open</span>
            )}
          </div>
          {station.openIssue && (
            <p className="staff-small staff-issue-note">{station.openIssue.note}</p>
          )}
        </td>
        <td className="staff-count">{station.reportsSinceRestock}</td>
        <td>
          {station.latestReportAt ? (
            <time dateTime={station.latestReportAt}>{formatStaffTime(station.latestReportAt)}</time>
          ) : (
            <span className="staff-muted">No student report</span>
          )}
        </td>
        <td>
          {station.lastRestock ? (
            <>
              <time dateTime={station.lastRestock.at}>
                {formatStaffTime(station.lastRestock.at)}
              </time>
              <span className="staff-small staff-muted staff-block">
                {station.lastRestock.actor}
              </span>
            </>
          ) : (
            <span className="staff-muted">No restock recorded</span>
          )}
        </td>
        <td>
          <div className="staff-row-actions">
            <button
              type="button"
              className="staff-button staff-button--primary"
              aria-label={`Mark restocked: ${station.location.label}`}
              onClick={() => {
                onAction('RESTOCK');
              }}
            >
              Mark restocked
            </button>
            {station.openIssue && (
              <button
                type="button"
                className="staff-button staff-button--issue"
                aria-label={`Mark issue resolved: ${station.location.label}`}
                onClick={() => {
                  onAction('RESOLVE_ISSUE');
                }}
              >
                Mark issue resolved
              </button>
            )}
            <button
              type="button"
              className="staff-button staff-button--quiet"
              aria-expanded={historyOpen}
              aria-controls={historyId}
              aria-label={`${historyOpen ? 'Hide' : 'View'} history: ${station.location.label}`}
              onClick={onHistory}
            >
              {historyOpen ? 'Hide history' : 'History'}
            </button>
          </div>
        </td>
      </tr>
      <tr hidden={!historyOpen} className="staff-history-row">
        <td colSpan={8}>
          <section id={historyId} aria-label={`History for ${station.location.label}`}>
            <h3>Station history</h3>
            <p className="staff-small staff-muted">
              Sample reports and demo confirmations, newest first.
            </p>
            {station.history.length === 0 ? (
              <p className="staff-muted">No sample activity for this station.</p>
            ) : (
              <ol className="staff-history-list">
                {[...station.history]
                  .sort((first, second) => Date.parse(second.at) - Date.parse(first.at))
                  .map((event) => (
                    <li key={event.id}>
                      <ActivityEntry event={event} />
                    </li>
                  ))}
              </ol>
            )}
          </section>
        </td>
      </tr>
    </>
  );
}

export default function StaffPage({ initialNow }: Readonly<{ initialNow?: string }>) {
  const [load, setLoad] = useState(() => loadDemo(initialNow ?? new Date().toISOString()));
  const [buildingId, setBuildingId] = useState('all');
  const [filter, setFilter] = useState<StationFilter>('attention');
  const [historyId, setHistoryId] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [feedback, setFeedback] = useState('');
  const actionSequence = useRef(0);
  const filterRef = useRef<HTMLSelectElement>(null);
  const overview = load.ok ? load.overview : null;
  const summary = overview ? summarizeOverview(overview) : null;
  const stations = overview
    ? filterStations(overview, buildingId, filter).sort(
        (first, second) =>
          first.location.buildingName.localeCompare(second.location.buildingName) ||
          first.location.label.localeCompare(second.location.label),
      )
    : [];
  const activity = overview ? recentActivity(overview, buildingId) : [];

  function confirmAction(note: string): string | null {
    if (!overview || !pending)
      return 'The station could not be loaded. Close this dialog and try again.';
    actionSequence.current += 1;
    const result = applyDemoAction(
      overview,
      {
        locationId: pending.station.location.id,
        kind: pending.kind,
        note,
      },
      { at: new Date().toISOString(), id: `demo-action-${String(actionSequence.current)}` },
    );
    if (!result.ok) return result.error;
    setLoad({ ok: true, overview: result.overview });
    setFeedback(result.message);
    setPending(null);
    requestAnimationFrame(() => {
      filterRef.current?.focus();
    });
    return null;
  }

  return (
    <div className="staff-page">
      <a className="staff-skip-link" href="#staff-main">
        Skip to station directory
      </a>
      <header className="staff-header">
        <div className="staff-header-inner">
          <div>
            <p className="staff-eyebrow">Eastern Michigan University · Women’s Resource Center</p>
            <p className="staff-brand">Changing the Cycle</p>
            <p className="staff-header-subtitle">WRC staff dashboard</p>
          </div>
          <div className="staff-header-links">
            <span className="staff-demo-access">Demo access</span>
            <a className="staff-button" href="/">
              Student page
            </a>
          </div>
        </div>
      </header>
      <main id="staff-main" className="staff-main" tabIndex={-1}>
        <aside className="staff-demo-banner" aria-label="Demo information">
          <strong>Demo only — sample updates.</strong> Real location names, simulated reports.
          Actions reset on refresh. No database, sign-in, or WRC notifications are connected.
          Student report previews do not appear here yet.
        </aside>
        {!overview || !summary ? (
          <section className="staff-panel staff-empty" role="alert">
            <h1>The demo dashboard couldn’t load</h1>
            <p>Try loading the sample directory again.</p>
            <button
              type="button"
              className="staff-button staff-button--primary"
              onClick={() => {
                setLoad(loadDemo(new Date().toISOString()));
              }}
            >
              Reload demo
            </button>
          </section>
        ) : (
          <>
            <div className="staff-section-heading">
              <div>
                <h1>Station overview</h1>
                <p className="staff-muted">See where products or repairs are needed.</p>
              </div>
              <p className="staff-small staff-muted staff-asof">
                Sample snapshot
                <br />
                <time dateTime={overview.asOf}>{formatStaffTime(overview.asOf)}</time>
              </p>
            </div>
            <div className="staff-summary" aria-label="Sample station totals across the directory">
              {[
                {
                  label: 'Need attention',
                  count: summary.attention,
                  tone: 'attention',
                  hint: 'Refill or repair needed',
                },
                {
                  label: 'Reported empty',
                  count: summary.empty,
                  tone: 'empty',
                  hint: 'Need products',
                },
                {
                  label: 'Running low',
                  count: summary.low,
                  tone: 'low',
                  hint: 'Need a refill soon',
                },
                {
                  label: 'Technical issues',
                  count: summary.issues,
                  tone: 'issue',
                  hint: 'Need a separate resolution',
                },
                {
                  label: 'Restocked · 7 days',
                  count: summary.restocked,
                  tone: 'available',
                  hint: 'Stations with a staff confirmation',
                },
              ].map((card) => (
                <section
                  key={card.label}
                  className={`staff-summary-card staff-summary-card--${card.tone}`}
                >
                  <h2>{card.label}</h2>
                  <p className="staff-summary-count">{card.count}</p>
                  <p className="staff-small staff-muted">{card.hint}</p>
                </section>
              ))}
            </div>
            <section
              className="staff-panel staff-directory"
              aria-labelledby="staff-directory-title"
            >
              <div className="staff-panel-heading">
                <h2 id="staff-directory-title">Station directory</h2>
                <p className="staff-small staff-muted">
                  Status and report counts below are sample data.
                </p>
                <div className="staff-filters">
                  <div>
                    <label className="staff-label" htmlFor="staff-building">
                      Building
                    </label>
                    <select
                      id="staff-building"
                      className="staff-input"
                      value={buildingId}
                      onChange={(event) => {
                        setBuildingId(event.target.value);
                        setHistoryId(null);
                      }}
                    >
                      <option value="all">All buildings</option>
                      {[...LOCATION_DIRECTORY]
                        .sort((first, second) => first.name.localeCompare(second.name))
                        .map((building) => (
                          <option key={building.id} value={building.id}>
                            {building.name}
                          </option>
                        ))}
                    </select>
                  </div>
                  <div>
                    <label className="staff-label" htmlFor="staff-status">
                      Status
                    </label>
                    <select
                      ref={filterRef}
                      id="staff-status"
                      className="staff-input"
                      value={filter}
                      onChange={(event) => {
                        if (isStationFilter(event.target.value)) {
                          setFilter(event.target.value);
                          setHistoryId(null);
                        }
                      }}
                    >
                      {STATUS_FILTERS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <p className="staff-result-count" role="status">
                  Showing {stations.length} of {overview.stations.length} listed stations
                </p>
                <p className="staff-small staff-muted">
                  A station can need both a refill and a repair. “Mark restocked” keeps its
                  technical issue open.
                </p>
                {feedback && (
                  <p className="staff-success" role="status">
                    {feedback}
                  </p>
                )}
              </div>
              {stations.length === 0 ? (
                <div className="staff-empty">
                  <h3>No stations match these filters</h3>
                  <p className="staff-muted">
                    Try another status or building. Some buildings still need individual room
                    details before their stations can be listed.
                  </p>
                  <button
                    type="button"
                    className="staff-button"
                    onClick={() => {
                      setBuildingId('all');
                      setFilter('all');
                      setHistoryId(null);
                    }}
                  >
                    Show all stations
                  </button>
                </div>
              ) : (
                <div
                  className="staff-table-scroll"
                  role="region"
                  aria-label="Station directory table, scroll horizontally on small screens"
                  tabIndex={0}
                >
                  <table className="staff-table">
                    <caption className="staff-visually-hidden">
                      WRC station directory with sample status, reports, restocks and actions. All
                      times are in Detroit time.
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">Building</th>
                        <th scope="col">Floor</th>
                        <th scope="col">Station</th>
                        <th scope="col">Status</th>
                        <th scope="col">Reports since restock</th>
                        <th scope="col">Latest report</th>
                        <th scope="col">Last restock</th>
                        <th scope="col">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stations.map((station) => (
                        <StationRow
                          key={station.location.id}
                          station={station}
                          historyOpen={historyId === station.location.id}
                          onHistory={() => {
                            setHistoryId(
                              historyId === station.location.id ? null : station.location.id,
                            );
                          }}
                          onAction={(kind) => {
                            setPending({ station, kind });
                          }}
                        />
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
            <div className="staff-bottom-grid">
              <section className="staff-panel" aria-labelledby="staff-activity-title">
                <div className="staff-panel-heading">
                  <h2 id="staff-activity-title">Recent activity</h2>
                  <p className="staff-small staff-muted">
                    Sample reports and demo actions. The building filter applies here too.
                  </p>
                </div>
                {activity.length === 0 ? (
                  <p className="staff-empty staff-muted">No sample activity for this building.</p>
                ) : (
                  <ol className="staff-activity-feed">
                    {activity.map((event) => (
                      <li key={event.id}>
                        <p className="staff-activity-location">{event.location.label}</p>
                        <ActivityEntry event={event} />
                      </li>
                    ))}
                  </ol>
                )}
              </section>
              <section
                className="staff-panel staff-directory-notes"
                aria-labelledby="staff-location-notes-title"
              >
                <h2 id="staff-location-notes-title">About this directory</h2>
                <p>
                  Includes individually described dispensers and baskets from Changing the Cycle.
                </p>
                <p className="staff-muted">
                  Unreported stations say “No report data.” Their stock has not been confirmed.
                  Missing floors stay “Not listed.”
                </p>
                <details>
                  <summary>{PENDING_LOCATION_COUNT} location groups need room details</summary>
                  <p className="staff-small staff-muted">
                    These descriptions may cover several stations. They cannot receive separate
                    reports or QR labels until WRC clarifies each one.
                  </p>
                  <ul className="staff-pending-list">
                    {LOCATION_DIRECTORY.flatMap((building) =>
                      building.pending.map((item) => (
                        <li key={`${building.id}-${item.description}`}>
                          <strong>{building.name}</strong>
                          <p>{item.description}</p>
                          <p className="staff-small staff-muted">{item.reason}</p>
                        </li>
                      )),
                    )}
                  </ul>
                </details>
                <p className="staff-small staff-muted">
                  Coming-soon locations are excluded. WRC sign-in, live reports and database
                  connections will be set up after review.
                </p>
              </section>
            </div>
            <p className="staff-footer">
              All times shown in Detroit time · Demo changes are held in this page only
            </p>
          </>
        )}
      </main>
      {pending && (
        <ConfirmationDialog
          pending={pending}
          onCancel={() => {
            setPending(null);
          }}
          onConfirm={confirmAction}
        />
      )}
    </div>
  );
}
