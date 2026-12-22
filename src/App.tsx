import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { StudentPage } from './student/StudentPage';

// Decisions log section 2: students never download dashboard code.
// The staff area loads only when /staff is opened.
const StaffPage = lazy(() => import('./staff/StaffPage'));

export function App() {
  return (
    <Routes>
      <Route path="/" element={<StudentPage />} />
      <Route
        path="/staff/*"
        element={
          <Suspense fallback={<p className="shell-note">Loading…</p>}>
            <StaffPage />
          </Suspense>
        }
      />
      <Route path="*" element={<StudentPage />} />
    </Routes>
  );
}
