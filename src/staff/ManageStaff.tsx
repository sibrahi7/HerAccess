import { useEffect, useRef, useState } from 'react';
import type { ApprovedStaff } from '../shared/rpcContracts';
import type { StaffApi } from './staffApi';

type StaffChange = Readonly<{
  action: 'REMOVE' | 'ROLE' | 'ADD';
  email: string;
  role: 'admin' | 'staff';
}>;
export default function ManageStaff({
  api,
  onChanged,
}: Readonly<{ api: StaffApi; onChanged: () => void }>) {
  const [staff, setStaff] = useState<readonly ApprovedStaff[] | null>(null);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'admin' | 'staff'>('staff');
  const [pending, setPending] = useState<StaffChange | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    let active = true;
    void api
      .manage()
      .then((rows) => {
        if (active) setStaff(rows);
      })
      .catch((e: unknown) => {
        if (active)
          setError(e instanceof Error ? e.message : 'The staff list could not be loaded.');
      });
    return () => {
      active = false;
    };
  }, [api]);
  useEffect(() => {
    const current = dialog.current;
    if (!pending || !current) return;
    current.showModal();
    return () => {
      if (current.open) current.close();
    };
  }, [pending]);
  async function save(change: StaffChange) {
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      setStaff(await api.manage(change.action, change.email, change.role));
      setPending(null);
      setEmail('');
      setFeedback(`Staff access updated for ${change.email}. No invitation email was sent.`);
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The staff change could not be saved.');
    } finally {
      setBusy(false);
    }
  }
  const activeAdmins =
    staff?.filter((person) => person.active && person.role === 'admin').length ?? 0;
  return (
    <section className="staff-panel staff-manage" aria-labelledby="staff-manage-title">
      <div className="staff-panel-heading">
        <h2 id="staff-manage-title">Manage staff access</h2>
        <p className="staff-small staff-muted">
          Admins approve the email addresses that can sign in. Adding an address sends no
          invitation.
        </p>
        <form
          className="staff-add-form"
          onSubmit={(event) => {
            event.preventDefault();
            setPending({ action: 'ADD', email: email.trim().toLowerCase(), role });
            setError('');
          }}
        >
          <div>
            <label className="staff-label" htmlFor="staff-add-email">
              Staff email
            </label>
            <input
              className="staff-input"
              id="staff-add-email"
              type="email"
              required
              maxLength={254}
              value={email}
              disabled={busy}
              onChange={(event) => {
                setEmail(event.target.value);
              }}
            />
          </div>
          <div>
            <label className="staff-label" htmlFor="staff-add-role">
              Role
            </label>
            <select
              className="staff-input"
              id="staff-add-role"
              value={role}
              disabled={busy}
              onChange={(event) => {
                setRole(event.target.value === 'admin' ? 'admin' : 'staff');
              }}
            >
              <option value="staff">Staff</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <button
            className="staff-button staff-button--primary"
            type="submit"
            disabled={busy || staff === null}
          >
            Approve staff email
          </button>
        </form>
        {!pending && error && (
          <p className="staff-error" role="alert">
            {error}
          </p>
        )}
        {feedback && (
          <p className="staff-success" role="status">
            {feedback}
          </p>
        )}
      </div>
      {staff === null ? (
        <div className="staff-empty">
          {error ? (
            <button
              className="staff-button"
              type="button"
              onClick={() => {
                setError('');
                void api
                  .manage()
                  .then(setStaff)
                  .catch((e: unknown) => {
                    setError(
                      e instanceof Error ? e.message : 'The staff list could not be loaded.',
                    );
                  });
              }}
            >
              Reload staff list
            </button>
          ) : (
            <p role="status">Loading approved staff…</p>
          )}
        </div>
      ) : staff.length === 0 ? (
        <p className="staff-empty">No staff entries were returned.</p>
      ) : (
        <div
          className="staff-table-scroll"
          tabIndex={0}
          role="region"
          aria-label="Approved staff list"
        >
          <table className="staff-manage-table">
            <caption className="staff-visually-hidden">Approved staff emails and roles</caption>
            <thead>
              <tr>
                <th scope="col">Email</th>
                <th scope="col">Role</th>
                <th scope="col">Access</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {staff.map((person) => {
                const protectedAdmin =
                  person.permanent ||
                  (person.active && person.role === 'admin' && activeAdmins <= 1);
                return (
                  <tr key={person.email}>
                    <th scope="row">{person.email}</th>
                    <td>
                      {person.role === 'admin' ? 'Admin' : 'Staff'}
                      {person.permanent && (
                        <span className="staff-small staff-block">Permanent WRC admin</span>
                      )}
                    </td>
                    <td>{person.active ? 'Approved' : 'Removed'}</td>
                    <td>
                      <div className="staff-manage-actions">
                        {person.active ? (
                          <>
                            <button
                              className="staff-button"
                              type="button"
                              disabled={busy || protectedAdmin}
                              onClick={() => {
                                setPending({
                                  action: 'ROLE',
                                  email: person.email,
                                  role: person.role === 'admin' ? 'staff' : 'admin',
                                });
                                setError('');
                              }}
                            >
                              {person.role === 'admin' ? 'Change to staff' : 'Make admin'}
                            </button>
                            <button
                              className="staff-button"
                              type="button"
                              disabled={busy || protectedAdmin}
                              onClick={() => {
                                setPending({
                                  action: 'REMOVE',
                                  email: person.email,
                                  role: person.role,
                                });
                                setError('');
                              }}
                            >
                              Remove access
                            </button>
                          </>
                        ) : (
                          <button
                            className="staff-button"
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              setPending({ action: 'ADD', email: person.email, role: person.role });
                              setError('');
                            }}
                          >
                            Restore access
                          </button>
                        )}
                        {protectedAdmin && (
                          <span className="staff-small staff-muted">
                            {person.permanent ? 'Protected WRC admin' : 'Last active admin'}
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {pending && (
        <dialog
          ref={dialog}
          className="staff-dialog"
          aria-labelledby="staff-change-title"
          onCancel={(event) => {
            event.preventDefault();
            if (!busy) setPending(null);
          }}
        >
          <h2 id="staff-change-title">
            {pending.action === 'REMOVE'
              ? 'Remove staff access?'
              : pending.action === 'ROLE'
                ? 'Change staff role?'
                : 'Approve staff access?'}
          </h2>
          <p className="staff-dialog-location">{pending.email}</p>
          <p className="staff-muted">
            {pending.action === 'REMOVE'
              ? 'This account will lose access to staff requests immediately.'
              : `This account will have ${pending.role} access.`}
          </p>
          <p className="staff-small staff-muted">
            This change is recorded in staff history. No invitation email is sent.
          </p>
          {error && (
            <p className="staff-error" role="alert">
              {error}
            </p>
          )}
          <div className="staff-dialog-actions">
            <button
              className="staff-button"
              type="button"
              disabled={busy}
              onClick={() => {
                setPending(null);
                setError('');
              }}
            >
              Cancel
            </button>
            <button
              className="staff-button staff-button--primary"
              type="button"
              disabled={busy}
              onClick={() => {
                void save(pending);
              }}
            >
              {busy ? 'Saving…' : 'Confirm staff change'}
            </button>
          </div>
        </dialog>
      )}
    </section>
  );
}
