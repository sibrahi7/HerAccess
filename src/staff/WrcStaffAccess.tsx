import { useEffect, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import type { ProjectConfig } from '../shared/projectConfig';
import type { DatabaseOverview, FeedItem } from '../shared/rpcContracts';
import StaffDashboard from './StaffDashboard';
import { createStaffClient, staffApi, type StaffClient } from './staffApi';
import './StaffPage.css';

function AccessHeader({ email, onSignOut }: Readonly<{ email?: string; onSignOut?: () => void }>) {
  return (
    <header className="staff-header">
      <div className="staff-header-inner">
        <div>
          <p className="staff-eyebrow">Eastern Michigan University · Women’s Resource Center</p>
          <p className="staff-brand">Changing the Cycle</p>
          <p className="staff-header-subtitle">WRC staff access</p>
        </div>
        <div className="staff-header-links">
          {email && <span className="staff-small">{email}</span>}
          {onSignOut && (
            <button className="staff-button" type="button" onClick={onSignOut}>
              Sign out
            </button>
          )}
          <a className="staff-button" href="/">
            Student page
          </a>
        </div>
      </div>
    </header>
  );
}

function SignIn({
  client,
  initialError = '',
}: Readonly<{ client: StaffClient; initialError?: string }>) {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [stage, setStage] = useState<'email' | 'code'>('email');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialError);
  async function submit() {
    setBusy(true);
    setError('');
    try {
      if (stage === 'email') {
        const result = await client.auth.signInWithOtp({
          email: email.trim().toLowerCase(),
          options: { shouldCreateUser: true, emailRedirectTo: `${window.location.origin}/staff` },
        });
        if (result.error)
          throw new Error(
            'The sign-in code could not be sent. Check your email address and approved staff access, then try again.',
          );
        setStage('code');
      } else {
        if (!/^\d{6}$/.test(code)) throw new Error('Enter the six-digit code from your email.');
        const result = await client.auth.verifyOtp({
          email: email.trim().toLowerCase(),
          token: code,
          type: 'email',
        });
        if (result.error)
          throw new Error('This code could not be verified. Check the code or request a new one.');
      }
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Sign-in could not be completed. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="staff-page">
      <AccessHeader />
      <main className="staff-signin-main">
        <section className="staff-panel staff-signin-card">
          <p className="staff-eyebrow">Approved WRC staff only</p>
          <h1>Staff sign in</h1>
          <p className="staff-muted">
            Use your approved email to access station reports and updates.
          </p>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void submit();
            }}
          >
            <label className="staff-label" htmlFor="staff-email">
              Email address
            </label>
            <input
              id="staff-email"
              className="staff-input"
              type="email"
              autoComplete="email"
              required
              value={email}
              disabled={busy || stage === 'code'}
              onChange={(event) => {
                setEmail(event.target.value);
                setError('');
              }}
            />
            {stage === 'code' && (
              <>
                <p className="staff-small staff-muted" role="status">
                  If your email is approved, use the six-digit code from your inbox.
                </p>
                <label className="staff-label" htmlFor="staff-code">
                  Six-digit email code
                </label>
                <input
                  id="staff-code"
                  className="staff-input staff-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                  value={code}
                  disabled={busy}
                  onChange={(event) => {
                    setCode(event.target.value.replace(/\D/g, ''));
                    setError('');
                  }}
                />
              </>
            )}
            {error && (
              <p className="staff-error" role="alert">
                {error}
              </p>
            )}
            <button className="staff-button staff-button--primary" type="submit" disabled={busy}>
              {busy
                ? 'Please wait…'
                : stage === 'email'
                  ? 'Email me a sign-in code'
                  : 'Verify code and sign in'}
            </button>
            {stage === 'code' && (
              <button
                className="staff-button"
                type="button"
                disabled={busy}
                onClick={() => {
                  setStage('email');
                  setCode('');
                  setError('');
                }}
              >
                Use another email or request a new code
              </button>
            )}
          </form>
          <p className="staff-small staff-muted">
            Sign-in codes are for access only. WRC report notification emails are not enabled.
          </p>
        </section>
      </main>
    </div>
  );
}

export default function WrcStaffAccess({
  config,
  testClient,
}: Readonly<{ config: ProjectConfig; testClient?: StaffClient }>) {
  const [client] = useState(() => testClient ?? createStaffClient(config));
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [loaded, setLoaded] = useState<Readonly<{
    overview: DatabaseOverview;
    activity: readonly FeedItem[];
  }> | null>(null);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const sessionId = useRef<string | null>(null);
  const api = staffApi(client);
  useEffect(() => {
    let active = true;
    const { data } = client.auth.onAuthStateChange((_event, next) => {
      if (active) {
        const nextId = next?.user.id ?? null;
        if (sessionId.current !== nextId) setLoaded(null);
        sessionId.current = nextId;
        setSession(next);
        setError('');
      }
    });
    void client.auth
      .getSession()
      .then(({ data: initial, error: failure }) => {
        if (!active) return;
        if (failure) {
          setError('Your sign-in session could not be loaded. Please sign in again.');
          setSession(null);
        } else {
          const nextId = initial.session?.user.id ?? null;
          if (sessionId.current !== nextId) setLoaded(null);
          sessionId.current = nextId;
          setSession(initial.session);
        }
      })
      .catch(() => {
        if (active) {
          setError('Your sign-in session could not be loaded.');
          setSession(null);
        }
      });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [client]);
  useEffect(() => {
    if (!session) return;
    let active = true;
    const source = staffApi(client);
    void Promise.all([source.overview(), source.activity()])
      .then(([overview, activity]) => {
        if (active) {
          setLoaded({ overview, activity });
          setError('');
        }
      })
      .catch((e: unknown) => {
        if (active) setError(e instanceof Error ? e.message : 'Staff reports could not be loaded.');
      });
    return () => {
      active = false;
    };
  }, [client, session, reload]);
  async function signOut() {
    setLoaded(null);
    const { error: failure } = await client.auth.signOut({ scope: 'local' });
    if (failure) {
      setError('Sign-out could not be completed. Please try again.');
      return;
    }
    setSession(null);
    setError('');
  }
  if (session === null) return <SignIn client={client} initialError={error} />;
  if (session && loaded)
    return (
      <StaffDashboard
        connection={{
          initial: loaded.overview,
          activity: loaded.activity,
          api,
          onSignOut: signOut,
        }}
      />
    );
  return (
    <div className="staff-page">
      <AccessHeader
        {...(session?.user.email ? { email: session.user.email } : {})}
        {...(session
          ? {
              onSignOut: () => {
                void signOut();
              },
            }
          : {})}
      />
      <main className="staff-main">
        <section className="staff-panel staff-empty">
          {error ? (
            <>
              <h1>Staff access is unavailable</h1>
              <p role="alert">{error}</p>
              <button
                type="button"
                className="staff-button"
                onClick={() => {
                  setError('');
                  setReload(reload + 1);
                }}
              >
                Try again
              </button>
            </>
          ) : (
            <p role="status">{session ? 'Loading staff reports…' : 'Checking your sign-in…'}</p>
          )}
        </section>
      </main>
    </div>
  );
}
