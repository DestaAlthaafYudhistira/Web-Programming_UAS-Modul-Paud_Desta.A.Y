import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import Layout from './components/Layout';
import { Protected, RoleGate } from './components/Protected';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Topics from './pages/Topics';
import TopicDetail from './pages/TopicDetail';
import Anekdots from './pages/Anekdots';
import Reports from './pages/Reports';
import Planner from './pages/Planner';
import Classes from './pages/Classes';
import Teachers from './pages/Teachers';

/**
 * SI-PAUD - aplikasi perencanaan pembelajaran PAUD (SPA).
 * Peran:
 *  - Guru   : Topik/Modul, RPPM, RPPH, Catatan Anekdot, Laporan PDF
 *             (hanya data kelas tempat ia mengajar)
 *  - Kepsek : Perencanaan topik per bulan per semester, Kelas & Siswa,
 *             Data Guru (biodata + email OTP + kelas), melihat RPPM/RPPH
 *             tiap kelas secara detail, Laporan PDF
 */
export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route element={<Protected />}>
              <Route element={<Layout />}>
                <Route index element={<Dashboard />} />
                <Route path="topik" element={<Topics />} />
                <Route path="topik/:id" element={<TopicDetail />} />
                <Route path="anekdot" element={<Anekdots />} />
                <Route path="laporan" element={<Reports />} />
                <Route path="perencanaan" element={<RoleGate role="kepsek"><Planner /></RoleGate>} />
                <Route path="kelas" element={<RoleGate role="kepsek"><Classes /></RoleGate>} />
                <Route path="guru" element={<RoleGate role="kepsek"><Teachers /></RoleGate>} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
