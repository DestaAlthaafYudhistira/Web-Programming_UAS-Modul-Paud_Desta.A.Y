import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Loading } from './ui';

/** Hanya pengguna yang sudah masuk boleh melihat rute turunan. */
export function Protected() {
  const { profile, ready } = useAuth();
  if (!ready) return <Loading label="Menyiapkan aplikasi..." />;
  if (!profile) return <Navigate to="/login" replace />;
  return <Outlet />;
}

/** Gerbang peran: hanya peran tertentu (mis. kepala sekolah). */
export function RoleGate({ role, children }) {
  const { profile, ready } = useAuth();
  if (!ready) return <Loading label="Menyiapkan aplikasi..." />;
  if (profile?.role !== role) return <Navigate to="/" replace />;
  return children;
}
