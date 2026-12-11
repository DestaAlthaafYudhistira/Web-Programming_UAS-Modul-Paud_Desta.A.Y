import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import Navbar from 'react-bootstrap/Navbar';
import Nav from 'react-bootstrap/Nav';
import NavDropdown from 'react-bootstrap/NavDropdown';
import Container from 'react-bootstrap/Container';
import Badge from 'react-bootstrap/Badge';
import { useAuth } from '../context/AuthContext';
import { DEMO_MODE, SCHOOL_NAME } from '../api/config';

const NAV_LINKS = [
  { to: '/', label: 'Dashboard', icon: 'bi-speedometer2', end: true },
  { to: '/topik', label: 'Topik & Modul', icon: 'bi-journal-bookmark' },
  { to: '/anekdot', label: 'Catatan Anekdot', icon: 'bi-card-image' },
  { to: '/laporan', label: 'Laporan PDF', icon: 'bi-file-earmark-pdf' },
  { to: '/perencanaan', label: 'Perencanaan', icon: 'bi-calendar3', kepsek: true },
  { to: '/guru', label: 'Data Guru', icon: 'bi-person-badge', kepsek: true },
  { to: '/kelas', label: 'Kelas & Siswa', icon: 'bi-people', kepsek: true },
];

export default function Layout() {
  const { profile, isKepsek, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="d-flex flex-column min-vh-100">
      <Navbar variant="dark" expand="lg" className="navbar-app shadow-sm" sticky="top" collapseOnSelect>
        <Container fluid="xl">
          <Navbar.Brand className="fw-bold d-flex align-items-center gap-2" onClick={() => navigate('/')}>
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
              {NAV_LINKS.filter((l) => !l.kepsek || isKepsek).map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.end}
                  className={({ isActive }) =>
                    `nav-link d-flex align-items-center gap-2 text-nowrap ${isActive ? 'active' : ''}`
                  }
                >
                  <i className={`bi ${link.icon}`} aria-hidden="true" />
                  <span>{link.label}</span>
                </NavLink>
              ))}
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
