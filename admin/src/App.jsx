import { Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from './components/Layout';
import Dashboard from './pages/Dashboard';
import Subscriptions from './pages/Subscriptions';
import Messages from './pages/Messages';
import Logs from './pages/Logs';
import MailSettings from './pages/MailSettings';
import AdminPanel from './pages/AdminPanel';
import Login from './pages/Login';
import Register from './pages/Register';
import VerifyPhone from './pages/VerifyPhone';
import { AuthVerifier } from './components/AuthVerifier';

function parseAuthUser() {
  try {
    return JSON.parse(localStorage.getItem('authUser') || 'null');
  } catch {
    return null;
  }
}

function RequireAuth({ children }) {
  const token = localStorage.getItem('authToken');
  if (!token) return <Navigate to="/login" replace />;
  const u = parseAuthUser();
  if (u && u.phoneVerified === false) {
    localStorage.removeItem('authToken');
    localStorage.removeItem('authUser');
    return <Navigate to="/login" replace />;
  }
  return <AuthVerifier>{children}</AuthVerifier>;
}

function PublicOnly({ children }) {
  const token = localStorage.getItem('authToken');
  if (token) return <Navigate to="/" replace />;
  return children;
}

function RequireAdmin({ children }) {
  const token = localStorage.getItem('authToken');
  if (!token) return <Navigate to="/login" replace />;
  const u = parseAuthUser();
  if (u?.role !== 'admin') return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<PublicOnly><Login /></PublicOnly>} />
      <Route path="/register" element={<PublicOnly><Register /></PublicOnly>} />
      <Route path="/verify-phone" element={<PublicOnly><VerifyPhone /></PublicOnly>} />
      <Route path="/" element={<RequireAuth><Layout /></RequireAuth>}>
        <Route index element={<RequireAuth><Dashboard /></RequireAuth>} />
        <Route path="subscriptions" element={<RequireAuth><Subscriptions /></RequireAuth>} />
        <Route path="messages" element={<RequireAuth><Messages /></RequireAuth>} />
        <Route path="logs" element={<RequireAuth><Logs /></RequireAuth>} />
        <Route path="mail-settings" element={<RequireAuth><MailSettings /></RequireAuth>} />
        <Route
          path="admin"
          element={
            <RequireAdmin>
              <AdminPanel />
            </RequireAdmin>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
