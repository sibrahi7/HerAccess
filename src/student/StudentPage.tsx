import { appConfig } from '../shared/projectConfig';
import ConnectedStudentPage from './ConnectedStudentPage';
import { StudentHeader } from './StudentReportForm';
export { StudentReportForm } from './StudentReportForm';
import './StudentPage.css';

export function StudentPage(props: Readonly<{ initialSearch?: string }> = {}) {
  const config = appConfig();
  if (config.mode === 'error')
    return (
      <div className="student-page">
        <StudentHeader />
        <main className="student-main">
          <h1>Reporting connection needs setup</h1>
          <p role="alert">{config.message}</p>
        </main>
      </div>
    );
  return <ConnectedStudentPage config={config.project} {...props} />;
}
