import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Alert from 'react-bootstrap/Alert';
import Col from 'react-bootstrap/Col';
import Container from 'react-bootstrap/Container';
import Row from 'react-bootstrap/Row';
import { SUPABASE_READY } from './api/config';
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
import MyClass from './pages/MyClass';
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

/** Layar peringatan bila .env belum dikonfigurasi. */
function MissingConfig() {
  return (
    <main className="min-vh-100 d-flex align-items-center bg-brand-soft py-4">
      <Container>
        <Row className="justify-content-center">
          <Col md={8} lg={6}>
            <Alert variant="danger" className="shadow">
              <Alert.Heading>
                <i className="bi bi-plug me-2" aria-hidden="true" />
                Koneksi Supabase belum diatur
              </Alert.Heading>
              <p className="mb-2">
                Aplikasi ini terhubung langsung ke Supabase. Buat file{' '}
                <code>.env</code> di folder proyek (salin dari{' '}
                <code>.env.example</code>) lalu isi:
              </p>
              <pre className="bg-light border rounded p-2 small mb-2">
{`VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=...`}
              </pre>
              <p className="mb-0">
                Nilainya diambil dari Supabase Dashboard → Project Settings →
                API. Setelah file tersimpan, jalankan ulang{' '}
                <code>npm run dev</code>.
              </p>
            </Alert>
          </Col>
        </Row>
      </Container>
    </main>
  );
}

export default function App() {
  if (!SUPABASE_READY) return <MissingConfig />;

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
                <Route path="kelas/:id" element={<RoleGate role="kepsek"><Classes /></RoleGate>} />
                <Route path="kelas-saya" element={<RoleGate role="guru"><MyClass /></RoleGate>} />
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
