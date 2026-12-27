import { useEffect, useRef, useState } from 'react';
import { LOCATION_DIRECTORY, PENDING_LOCATION_COUNT } from '../student/locations';
import {
  activityDescription,
  filterStations,
  formatStaffTime,
  STAFF_NOTE_LIMIT,
} from './staffPresentation';
import {
  isStationFilter,
  STATUS_FILTERS,
  type StaffActionKind,
  type StaffActivity,
  type StaffStation,
  type StationFilter,
  type StockStatus,
} from './staffTypes';
import './StaffPage.css';
import type { DatabaseOverview, FeedItem } from '../shared/rpcContracts';
import type { StaffApi } from './staffApi';
import ManageStaff from './ManageStaff';

type PendingAction = Readonly<{ station: StaffStation; kind: StaffActionKind }>;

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
  onConfirm: (note: string) => Promise<string | null>;
}>) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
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
        if (!saving) onCancel();
      }}
    >
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          setSaving(true);
          void onConfirm(note).then((failure) => {
            if (failure) {
              setError(failure);
              setSaving(false);
            }
          });
        }}
      >
        <p className="staff-eyebrow">Confirm staff action</p>
        <h2 id="staff-dialog-title">
          {restocking ? 'Mark station restocked?' : 'Mark technical issue resolved?'}
        </h2>
        <p className="staff-dialog-location">{pending.station.location.label}</p>
        <p id="staff-dialog-description" className="staff-muted">
          {restocking
            ? 'This updates the stock status and resets the report count. Any open technical issue stays open.'
            : 'This closes the technical issue. The stock status and last restock stay as they are.'}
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
          disabled={saving}
          aria-describedby={`staff-note-help${error ? ' staff-action-error' : ''}`}
          aria-invalid={error ? true : undefined}
          onChange={(event) => {
            setNote(event.target.value);
            setError(null);
          }}
        />
        <p id="staff-note-help" className="staff-small staff-muted">
          Staff only. Up to 500 characters. Recorded at the current time; no backdating.
        </p>
        {error && (
          <p id="staff-action-error" className="staff-error" role="alert">
            {error}
          </p>
        )}
        <p className="staff-small staff-muted">
          This action is saved with your account and the current time. WRC report emails are off.
        </p>
        <div className="staff-dialog-actions">
          <button type="button" className="staff-button" onClick={onCancel} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="staff-button staff-button--primary" disabled={saving}>
            {saving ? 'Saving…' : restocking ? 'Confirm restock' : 'Confirm resolution'}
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
              Recent station history, newest first (up to 30 entries).
            </p>
            {station.history.length === 0 ? (
              <p className="staff-muted">No activity for this station yet.</p>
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

export type DashboardConnection = Readonly<{
  initial: DatabaseOverview;
  activity: readonly FeedItem[];
  api: StaffApi;
  onSignOut: () => Promise<void>;
}>;
export default function StaffDashboard({
  connection,
}: Readonly<{ connection: DashboardConnection }>) {
  const [overview, setOverview] = useState<DatabaseOverview>(connection.initial);
  const [databaseActivity, setDatabaseActivity] = useState<readonly FeedItem[]>(
    connection.activity,
  );
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState('');
  const [buildingId, setBuildingId] = useState('all');
  const [filter, setFilter] = useState<StationFilter>('attention');
  const [historyId, setHistoryId] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [feedback, setFeedback] = useState('');
  const filterRef = useRef<HTMLSelectElement>(null);
  const summary = overview.summary;
  const stations = filterStations(overview, buildingId, filter).sort(
    (first, second) =>
      first.location.buildingName.localeCompare(second.location.buildingName) ||
      first.location.label.localeCompare(second.location.label),
  );
  const buildings = [
    ...new Map(
      overview.stations.map(({ location }) => [
        location.buildingId,
        { id: location.buildingId, name: location.buildingName },
      ]),
    ).values(),
  ].sort((first, second) => first.name.localeCompare(second.name));
  const activity = databaseActivity.filter(
    (event) => buildingId === 'all' || event.location.buildingId === buildingId,
  );

  async function refresh() {
    setRefreshing(true);
    setRefreshError('');
    try {
      const [next, events] = await Promise.all([
        connection.api.overview(),
        connection.api.activity(),
      ]);
      setOverview(next);
      setDatabaseActivity(events);
    } catch (e) {
      setRefreshError(e instanceof Error ? e.message : 'Updates could not be loaded. Try again.');
    } finally {
      setRefreshing(false);
    }
  }

  async function confirmAction(note: string): Promise<string | null> {
    if (!pending) return 'Select a station and try again.';
    try {
      const next = await connection.api.logAction({
        locationId: pending.station.location.id,
        kind: pending.kind,
        note,
      });
      setOverview(next);
      setFeedback(
        `${pending.kind === 'RESTOCK' ? 'Restock' : 'Issue resolution'} saved for ${pending.station.location.label}.`,
      );
      setPending(null);
      try {
        setDatabaseActivity(await connection.api.activity());
      } catch {
        setRefreshError('The action was saved. Refresh updates to reload the activity feed.');
      }
      requestAnimationFrame(() => {
        filterRef.current?.focus();
      });
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : 'This action could not be saved. Please try again.';
    }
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
            <span className="staff-account">{overview.currentUser.email}</span>
            <button
              type="button"
              className="staff-button"
              onClick={() => {
                void connection.onSignOut();
              }}
            >
              Sign out
            </button>
            <a className="staff-button" href="/">
              Student page
            </a>
          </div>
        </div>
      </header>
      <main id="staff-main" className="staff-main" tabIndex={-1}>
        <aside className="staff-connection-banner" aria-label="Dashboard information">
          <strong>Connected to the reporting database.</strong> Reports and staff actions are saved.
          Email alerts are off. Use “Refresh updates” to load the latest reports.
        </aside>
        <>
          <div className="staff-section-heading">
            <div>
              <h1>Station overview</h1>
              <p className="staff-muted">See where products or repairs are needed.</p>
            </div>
            <p className="staff-small staff-muted staff-asof">
              Last loaded
              <br />
              <time dateTime={overview.asOf}>{formatStaffTime(overview.asOf)}</time>
            </p>
          </div>
          <div className="staff-summary" aria-label="Station totals across the directory">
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
          <section className="staff-panel staff-directory" aria-labelledby="staff-directory-title">
            <div className="staff-panel-heading">
              <h2 id="staff-directory-title">Station directory</h2>
              <p className="staff-small staff-muted">
                Status and counts are calculated in the database.
              </p>
              <button
                type="button"
                className="staff-button staff-refresh"
                disabled={refreshing}
                onClick={() => {
                  void refresh();
                }}
              >
                {refreshing ? 'Loading updates…' : 'Refresh updates'}
              </button>
              {refreshError && (
                <p className="staff-error" role="alert">
                  {refreshError}
                </p>
              )}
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
                    {buildings.map((building) => (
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
                A station can need both a refill and a repair. “Mark restocked” keeps its technical
                issue open.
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
                  Try another status or building. Some buildings still need individual room details
                  before their stations can be listed.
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
                    WRC station directory with reported status, reports, restocks and actions. All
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
                  Latest reports and staff confirmations. The building filter applies here too.
                </p>
              </div>
              {activity.length === 0 ? (
                <p className="staff-empty staff-muted">No activity for this building yet.</p>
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
              <p>Includes individually described dispensers and baskets from Changing the Cycle.</p>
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
                Coming-soon locations are excluded. Only approved staff accounts can access this
                dashboard.
              </p>
            </section>
          </div>
          {overview.currentUser.role === 'admin' && (
            <ManageStaff
              api={connection.api}
              onChanged={() => {
                void refresh();
              }}
            />
          )}
          <p className="staff-footer">
            All times shown in Detroit time · Staff actions are saved with who and when
          </p>
        </>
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
