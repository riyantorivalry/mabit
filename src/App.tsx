import { lazy, Suspense } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import EventBoundary from './features/EventBoundary';
const ParticipantEntry = lazy(
  () => import('./features/registration/ParticipantEntry'),
);
const StaffDashboard = lazy(() => import('./features/staff/StaffDashboard'));
const ParticipantGame = lazy(() => import('./features/game/ParticipantGame'));
const ProjectorPage = lazy(() => import('./features/finale/ProjectorPage'));
const CapsulePage = lazy(() => import('./features/finale/CapsulePage'));
const QuizPage = lazy(() => import('./features/quiz/QuizPage'));
const FriendsPage = lazy(() => import('./features/friends/FriendsPage'));
const MemoryPage = lazy(() => import('./features/memory/MemoryPage'));
const RequiredQuizPage = lazy(() => import('./features/quiz/RequiredQuizPage'));
function App() {
  return (
    <EventBoundary>
      <Routes>
        <Route
          path="/e/:slug/required-quiz"
          element={
            <Suspense fallback={<p role="status">Menyiapkan kuis wajib…</p>}>
              <RequiredQuizPage />
            </Suspense>
          }
        />
        <Route
          path="/e/:slug/friends"
          element={
            <Suspense fallback={<p role="status">Memuat Tantangan Kenalan…</p>}>
              <FriendsPage />
            </Suspense>
          }
        />
        <Route
          path="/e/:slug/memories"
          element={
            <Suspense fallback={<p role="status">Menyiapkan Buku Kenangan…</p>}>
              <MemoryPage />
            </Suspense>
          }
        />
        <Route
          path="/e/:slug/quiz"
          element={
            <Suspense fallback={<p role="status">Menyiapkan kuis…</p>}>
              <QuizPage />
            </Suspense>
          }
        />
        <Route
          path="/e/:slug/display"
          element={
            <Suspense fallback={<p role="status">Memuat proyektor…</p>}>
              <ProjectorPage />
            </Suspense>
          }
        />
        <Route
          path="/display"
          element={
            <Suspense fallback={<p role="status">Memuat proyektor…</p>}>
              <ProjectorPage />
            </Suspense>
          }
        />
        <Route
          path="/e/:slug/capsule"
          element={
            <Suspense fallback={<p role="status">Memuat kenangan…</p>}>
              <CapsulePage />
            </Suspense>
          }
        />
        <Route
          path="/e/:slug/game"
          element={
            <Suspense fallback={<p role="status">Memuat misi…</p>}>
              <ParticipantGame />
            </Suspense>
          }
        />
        <Route
          path="/e/:slug/reviews"
          element={
            <Suspense fallback={<p role="status">Memuat jawaban kelompok…</p>}>
              <StaffDashboard gameOnly />
            </Suspense>
          }
        />
        <Route
          path="/staff"
          element={
            <Suspense fallback={<p role="status">Memuat ruang panitia…</p>}>
              <StaffDashboard />
            </Suspense>
          }
        />
        <Route
          path="/e/:slug/staff"
          element={
            <Suspense fallback={<p role="status">Memuat ruang panitia…</p>}>
              <StaffDashboard />
            </Suspense>
          }
        />
        <Route path="/" element={<Page />} />
        <Route path="/e/:slug/*" element={<Page />} />
        <Route
          path="*"
          element={
            <div className="not-found">
              <h1>Halaman tidak ditemukan</h1>
              <Link to="/">Kembali ke Jejak Sahabat</Link>
            </div>
          }
        />
      </Routes>
    </EventBoundary>
  );
}
function Page() {
  return (
    <Suspense fallback={<p role="status">Menyiapkan halaman...</p>}>
      <ParticipantEntry />
    </Suspense>
  );
}
export default App;
