import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import Navbar from 'react-bootstrap/Navbar';
import Nav from 'react-bootstrap/Nav';
import NavDropdown from 'react-bootstrap/NavDropdown';
import Container from 'react-bootstrap/Container';
import Badge from 'react-bootstrap/Badge';
import { useAuth } from '../context/AuthContext';
import { DEMO_MODE, SCHOOL_NAME } from '../api/config';

/**
 * Navbar RINGKAS — menu dikelompokkan dalam dropdown agar tidak
 * melebar sampai keluar layar (layout sebelumnya 7 item sekaligus):
 *
 *   Kepala Sekolah: [Dashboard] [Pembelajaran v] [Data Sekolah v] [Laporan PDF]
 *   Guru          : [Dashboard] [Pembelajaran v] [Laporan PDF]
 *
 * Grup "Pembelajaran" : Perencanaan (khusus kepsek — satu-satunya yang bisa
 *                       dibuat/ubah kepsek), Topik & Modul, Catatan Anekdot.
 *                       Untuk kepsek, Topik & Catatan Anekdot hanya-lihat
 *                       (detail), tanpa tombol tambah/ubah.
 * Grup "Data Sekolah" : Kelas & Siswa, Data Guru (seluruh grup khusus kepsek;
 *                       otomatis hilang bagi guru sehingga menu guru pun ringkas).
 * Item bertanda kepsek:true hanya tampil untuk Kepala Sekolah.
 */
const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: 'bi-speedometer2', end: true },
  {
    label: 'Pembelajaran',
    icon: 'bi-journal-bookmark',
    items: [
      { to: '/perencanaan', label: 'Perencanaan', icon: 'bi-calendar3', kepsek: true },
      { to: '/topik', label: 'Topik & Modul', icon: 'bi-journal-bookmark' },
      { to: '/anekdot', label: 'Catatan Anekdot', icon: 'bi-card-image' },
    ],
  },
  {
    label: 'Data Sekolah',
    icon: 'bi-people',
    kepsek: true,
    items: [
      { to: '/kelas', label: 'Kelas & Siswa', icon: 'bi-people' },
      { to: '/guru', label: 'Data Guru', icon: 'bi-person-badge' },
    ],
  },
  { to: '/laporan', label: 'Laporan PDF', icon: 'bi-file-earmark-pdf' },
];

const pathIsActive = (to, pathname, end) =>
  end || to === '/' ? pathname === to : pathname.startsWith(to);

/** Satu grup dropdown (mis. "Pembelajaran") dengan penanda menu aktif. */
function NavGroup({ group, isKepsek, pathname, onGo }) {
  const visible = group.items.filter((s) => !s.kepsek || isKepsek);
  if (!visible.length) return null;

  const groupActive = visible.some((s) => pathIsActive(s.to, pathname, s.end));

  return (
    <NavDropdown
      title={
        <span className="d-inline-flex align-items-center gap-2 text-nowrap">
          <i className={`bi ${group.icon}`} aria-hidden="true" />
          <span>{group.label}</span>
        </span>
      }
      menuVariant="dark"
      className={`text-nowrap ${groupActive ? 'active' : ''}`}
    >
      {visible.map((s) => (
        <NavDropdown.Item
          key={s.to}
          active={pathIsActive(s.to, pathname, s.end)}
          onClick={() => onGo(s.to)}
        >
          <i className={`bi ${s.icon} me-2`} aria-hidden="true" />
          {s.label}
        </NavDropdown.Item>
      ))}
    </NavDropdown>
  );
}

export default function Layout() {
  const { profile, isKepsek, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [expanded, setExpanded] = useState(false); // menu mobile (hamburger)

  const go = (to) => {
    setExpanded(false); // tutup menu mobile setelah memilih
    navigate(to);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="d-flex flex-column min-vh-100">
      <Navbar
        variant="dark"
        expand="lg"
        className="navbar-app shadow-sm"
        sticky="top"
        expanded={expanded}
        onToggle={setExpanded}
      >
        <Container fluid="xl">
          <Navbar.Brand className="fw-bold d-flex align-items-center gap-2" onClick={() => go('/')}>
            <i className="bi bi-brightness-alt-high-fill" aria-hidden="true" />
            <span>{SCHOOL_NAME}</span>
            {DEMO_MODE && (
              <Badge pill bg="warning" text="dark" className="d-none d-xl-inline-flex">
                Mode Demo
              </Badge>
            )}
          </Navbar.Brand>
          <Navbar.Toggle aria-controls="main-nav" />
          <Navbar.Collapse id="main-nav">
            <Nav className="me-auto flex-column flex-lg-row gap-1 mt-2 mt-lg-0">
              {NAV_ITEMS.filter((item) => !item.kepsek || isKepsek).map((item) =>
                item.items ? (
                  <NavGroup
                    key={item.label}
                    group={item}
                    isKepsek={isKepsek}
                    pathname={pathname}
                    onGo={go}
                  />
                ) : (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setExpanded(false)}
                    className={({ isActive }) =>
                      `nav-link d-flex align-items-center gap-2 text-nowrap ${isActive ? 'active' : ''}`
                    }
                  >
                    <i className={`bi ${item.icon}`} aria-hidden="true" />
                    <span>{item.label}</span>
                  </NavLink>
                ),
              )}
            </Nav>
            <Nav className="flex-row align-items-center gap-2 mt-2 mt-lg-0 ms-lg-2">
              <NavDropdown
                title={
                  <span className="d-inline-flex align-items-center gap-2 text-nowrap">
                    <i className="bi bi-person-circle" aria-hidden="true" />
                    <span className="d-none d-md-inline">{profile?.full_name}</span>
                    <Badge bg={isKepsek ? 'info' : 'success'}>
                      {isKepsek ? 'Kepala Sekolah' : 'Guru'}
                    </Badge>
                  </span>
                }
                menuVariant="dark"
                align="end"
              >
                <NavDropdown.ItemText className="small text-white-50">
                  Masuk sebagai {profile?.full_name} ({isKepsek ? 'Kepala Sekolah' : 'Guru'})
                </NavDropdown.ItemText>
                <NavDropdown.Divider />
                <NavDropdown.Item onClick={handleLogout}>
                  <i className="bi bi-box-arrow-right me-1" aria-hidden="true" /> Keluar
                </NavDropdown.Item>
              </NavDropdown>
            </Nav>
          </Navbar.Collapse>
        </Container>
      </Navbar>

      <main className="flex-grow-1 container-xl py-4">
        <Outlet />
      </main>

      <footer className="py-3 text-center text-muted small border-top bg-white">
        SI-PAUD {SCHOOL_NAME} - dibangun dengan React + Vite, Bootstrap, dan Supabase
        {DEMO_MODE && <span> - data demo tersimpan di browser ini</span>}
      </footer>
    </div>
  );
}
