import { appConfig } from '../shared/projectConfig';
import WrcStaffAccess from './WrcStaffAccess';

export default function StaffPage() {
  const config = appConfig();
  if (config.mode === 'error')
    return (
      <main className="shell">
        <h1>Staff connection needs setup</h1>
        <p role="alert">{config.message}</p>
      </main>
    );
  return <WrcStaffAccess config={config.project} />;
}
