import { useEffect, useState } from 'react';
import Alert from 'react-bootstrap/Alert';
import Badge from 'react-bootstrap/Badge';
import Button from 'react-bootstrap/Button';
import Card from 'react-bootstrap/Card';
import Col from 'react-bootstrap/Col';
import Row from 'react-bootstrap/Row';
import { Link, useLocation } from 'react-router-dom';
import { list } from '../api/db';
import { DEMO_MODE, SCHOOL_NAME } from '../api/config';
import { useAuth } from '../context/AuthContext';
import { EmptyState, Loading, PageHeader } from '../components/ui';
import {
  activeSemesterOf,
  fmtShort,
  semesterLabel,
  todayISO,
} from '../utils/dates';

export default function Dashboard() {
  const { profile, isKepsek } = useAuth();
  const location = useLocation();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [topics, rppm, rpph, anecdotes, semesters, classes, students] = await Promise.all([
          list('topics'),
          list('rppm', { order: 'week_number.asc' }),
          list('rpph', { order: 'date.asc' }),
          list('anecdotes', { order: 'date.desc' }),
          list('semesters'),
          list('classes'),
          list('students'),
        ]);
        if (mounted) {
          setData({ topics, rppm, rpph, anecdotes, semesters, classes, students });
        }
      } catch (err) {
        if (mounted) setError(err.message || 'Gagal memuat data');
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  if (error) {
    return (
      <>
        <PageHeader title="Dashboard" subtitle={SCHOOL_NAME} />
        <Alert variant="danger">{error}</Alert>
      </>
    );
  }
  if (!data) return <Loading label="Memuat ringkasan..." />;

  const today = todayISO();
  const semester = activeSemesterOf(data.semesters);
  const className = (id) => (data.classes.find((c) => c.id === id) || {}).name || '-';
  const studentName = (id) => (data.students.find((s) => s.id === id) || {}).full_name || '-';

  const activeTopics = data.topics.filter(
    (t) => t.start_date <= today && today <= t.end_date,
  );
  const currentWeek = (topicId) =>
    data.rppm.find((w) => w.topic_id === topicId && w.start_date <= today && today <= w.end_date);

  const stats = [
    { label: 'Topik berjalan', value: activeTopics.length, icon: 'bi-journal-bookmark', to: '/topik' },
    { label: 'RPPM dibuat', value: data.rppm.length, icon: 'bi-calendar-week', to: '/topik' },
    { label: 'RPPH dibuat', value: data.rpph.length, icon: 'bi-file-earmark-text', to: '/topik' },
    { label: 'Catatan anekdot', value: data.anecdotes.length, icon: 'bi-card-image', to: '/anekdot' },
  ];

  const quickActions = isKepsek
    ? [
        { to: '/perencanaan', label: 'Susun topik per bulan', icon: 'bi-calendar3' },
        { to: '/kelas', label: 'Lihat kelas & siswa', icon: 'bi-people' },
        { to: '/topik', label: 'Lihat RPPM/RPPH tiap kelas', icon: 'bi-journal-bookmark' },
        { to: '/laporan', label: 'Cetak laporan PDF', icon: 'bi-file-earmark-pdf' },
      ]
    : [
        { to: '/topik', label: 'Buat topik / modul', icon: 'bi-journal-plus' },
        { to: '/topik', label: 'Buat RPPM & RPPH', icon: 'bi-calendar-week' },
        { to: '/anekdot', label: 'Catatan anekdot + foto', icon: 'bi-camera' },
        { to: '/laporan', label: 'Cetak laporan PDF', icon: 'bi-file-earmark-pdf' },
      ];

  return (
    <>
      <PageHeader
        title={`Selamat datang, ${profile?.full_name || ''}`}
        subtitle={`${SCHOOL_NAME} - ${semester ? semesterLabel(semester) : 'tahun ajaran belum diatur'}`}
      />

      {location.state?.welcome && (
        <Alert variant="success" className="small">
          Berhasil masuk sebagai <strong>{location.state.welcome}</strong>.
        </Alert>
      )}
      {DEMO_MODE && (
        <Alert variant="warning" className="small">
          Mode demo: data contoh (Pos PAUD Lily) tersimpan di browser ini. Isi file .env untuk
          menghubungkan Supabase Anda.
        </Alert>
      )}

      <Row className="g-3 mb-4">
        {stats.map((s) => (
          <Col xs={6} lg={3} key={s.label}>
            <Link to={s.to} className="text-decoration-none">
              <Card className="link-card h-100 card-body">
                <div className="d-flex justify-content-between align-items-start">
                  <div>
                    <div className="stat-value text-brand">{s.value}</div>
                    <div className="text-muted small mt-1">{s.label}</div>
                  </div>
                  <i className={`bi ${s.icon} fs-3 text-brand opacity-25`} aria-hidden="true" />
                </div>
              </Card>
            </Link>
          </Col>
        ))}
      </Row>

      <Row className="g-3">
        <Col lg={isKepsek ? 6 : 7}>
          <Card className="h-100">
            <Card.Header className="fw-semibold">
              <i className="bi bi-journal-bookmark me-1" aria-hidden="true" />
              Topik berjalan hari ini
            </Card.Header>
            <Card.Body>
              {activeTopics.length === 0 && (
                <EmptyState
                  title="Tidak ada topik berjalan"
                  hint="Buat topik baru atau atur di Perencanaan Semester."
                />
              )}
              {activeTopics.map((t) => {
                const week = currentWeek(t.id);
                return (
                  <div key={t.id} className="border-bottom pb-2 mb-2">
                    <div className="d-flex justify-content-between align-items-start gap-2">
                      <div>
                        <Link to={`/topik/${t.id}`} className="fw-semibold text-decoration-none">
                          {t.title}
                        </Link>
                        <div className="text-muted small">
                          {className(t.class_id)} - {fmtShort(t.start_date)} s.d. {fmtShort(t.end_date)}
                        </div>
                      </div>
                      {week && (
                        <Badge bg="success" className="align-self-start">
                          Pekan ini: minggu ke-{week.week_number}
                        </Badge>
                      )}
                    </div>
                  </div>
                );
              })}
            </Card.Body>
          </Card>
        </Col>

        <Col lg={isKepsek ? 6 : 5}>
          <Card className="h-100">
            <Card.Header className="fw-semibold">
              <i className="bi bi-lightning-charge me-1" aria-hidden="true" />
              Aksi cepat
            </Card.Header>
            <Card.Body className="d-grid gap-2">
              {quickActions.map((a) => (
                <Link
                  key={a.label}
                  to={a.to}
                  className="btn btn-outline-primary d-flex align-items-center gap-2"
                >
                  <i className={`bi ${a.icon}`} aria-hidden="true" />
                  {a.label}
                </Link>
              ))}
            </Card.Body>
          </Card>
        </Col>

        <Col lg={12}>
          <Card>
            <Card.Header className="fw-semibold">
              <i className="bi bi-card-image me-1" aria-hidden="true" />
              Catatan anekdot terbaru
            </Card.Header>
            <Card.Body>
              {data.anecdotes.length === 0 && (
                <EmptyState title="Belum ada catatan anekdot" hint="Catat perkembangan anak per hari." />
              )}
              {data.anecdotes.slice(0, 5).map((a) => (
                <div key={a.id} className="border-bottom pb-2 mb-2">
                  <div className="small">
                    <strong>{studentName(a.student_id)}</strong>
                    <span className="text-muted"> - {fmtShort(a.date)}</span>
                    <Badge bg="secondary" className="ms-2">
                      {className(a.class_id)}
                    </Badge>
                  </div>
                  <div className="text-muted small w-min-0" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    {a.description}
                  </div>
                </div>
              ))}
              <div className="text-end">
                <Link to="/anekdot" className="btn btn-sm btn-outline-primary">
                  Lihat semua
                </Link>
              </div>
            </Card.Body>
          </Card>
        </Col>
      </Row>
    </>
  );
}
