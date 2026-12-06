import { useEffect, lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useReaderSettings, applySettingsToDOM } from './stores/readerSettings';
import Library from './routes/Library';
import BookDetail from './routes/BookDetail';
import Reader from './routes/Reader';
import Auth from './routes/Auth';
import AuthConfirm from './routes/AuthConfirm';
import Account from './routes/Account';
import Terms from './routes/Terms';
import NotFound from './routes/NotFound';

// Route admin lazy-load để không phình bundle chính của người đọc.
const AdminBooks = lazy(() => import('./routes/AdminBooks'));
const AdminBookEdit = lazy(() => import('./routes/AdminBookEdit'));
const AdminAnalytics = lazy(() => import('./routes/AdminAnalytics'));
const AdminAnnouncements = lazy(() => import('./routes/AdminAnnouncements'));
const AdminGenres = lazy(() => import('./routes/AdminGenres'));
const AdminSuggestions = lazy(() => import('./routes/AdminSuggestions'));

/** Đồng bộ reader settings → DOM (data-theme, CSS vars) ở cấp app. */
function SettingsApplier() {
  const theme = useReaderSettings((s) => s.theme);
  const sizeLevel = useReaderSettings((s) => s.sizeLevel);
  const font = useReaderSettings((s) => s.font);

  useEffect(() => {
    applySettingsToDOM({ theme, sizeLevel, font });
  }, [theme, sizeLevel, font]);

  // Khi theme = 'auto', theo dõi hệ điều hành đổi sáng/tối để áp lại ngay.
  useEffect(() => {
    if (theme !== 'auto') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applySettingsToDOM({ theme, sizeLevel, font });
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [theme, sizeLevel, font]);

  return null;
}

export default function App() {
  return (
    <>
      <SettingsApplier />
      <Routes>
        <Route path="/" element={<Library />} />
        <Route path="/truyen/:slug" element={<BookDetail />} />
        <Route path="/doc/:bookSlug/:chapterIndex" element={<Reader />} />
        <Route path="/dang-nhap" element={<Auth />} />
        <Route path="/auth" element={<Auth />} />
        <Route path="/auth/xac-nhan" element={<AuthConfirm />} />
        <Route path="/tai-khoan" element={<Account />} />
        <Route path="/dieu-khoan" element={<Terms />} />
        <Route
          path="/admin/books"
          element={
            <Suspense fallback={null}>
              <AdminBooks />
            </Suspense>
          }
        />
        <Route
          path="/admin/books/:id"
          element={
            <Suspense fallback={null}>
              <AdminBookEdit />
            </Suspense>
          }
        />
        <Route
          path="/admin/analytics"
          element={
            <Suspense fallback={null}>
              <AdminAnalytics />
            </Suspense>
          }
        />
        <Route
          path="/admin/announcements"
          element={
            <Suspense fallback={null}>
              <AdminAnnouncements />
            </Suspense>
          }
        />
        <Route
          path="/admin/genres"
          element={
            <Suspense fallback={null}>
              <AdminGenres />
            </Suspense>
          }
        />
        <Route
          path="/admin/suggestions"
          element={
            <Suspense fallback={null}>
              <AdminSuggestions />
            </Suspense>
          }
        />
        <Route path="/404" element={<NotFound />} />
        <Route path="*" element={<Navigate to="/404" replace />} />
      </Routes>
    </>
  );
}
