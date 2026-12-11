import { useEffect, useMemo, useState } from 'react';
import Alert from 'react-bootstrap/Alert';
import Badge from 'react-bootstrap/Badge';
import Button from 'react-bootstrap/Button';
import Card from 'react-bootstrap/Card';
import Col from 'react-bootstrap/Col';
import Form from 'react-bootstrap/Form';
import Row from 'react-bootstrap/Row';
import { Link, useSearchParams } from 'react-router-dom';
import { list, remove } from '../api/db';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { ConfirmModal, EmptyState, Loading, PageHeader } from '../components/ui';
import TopicFormModal from '../components/TopicFormModal';
import { activeSemesterOf, diffDays, fmtShort, semesterLabel } from '../utils/dates';

/** Daftar & kelola Topik/Modul pembelajaran (durasi minimal 1 bulan). */
export default function Topics() {
  const toast = useToast();
  const { isKepsek } = useAuth(); // kepsek: hanya melihat detail (CRUD lewat Perencanaan)
  const [searchParams] = useSearchParams();
  const [classes, setClasses] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [topics, setTopics] = useState([]);
  const [rppm, setRppm] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fClass, setFClass] = useState(searchParams.get('class_id') || '');
  const [fSem, setFSem] = useState('');
  const [q, setQ] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [confirm, setConfirm] = useState(null); // topic yang akan dihapus
  const [busyDelete, setBusyDelete] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const [cl, sm, tp, rp] = await Promise.all([
        list('classes'),
        list('semesters'),
        list('topics', { order: 'start_date.desc' }),
        list('rppm'),
      ]);
      setClasses(cl);
      setSemesters(sm);
      setTopics(tp);
      setRppm(rp);
      setFSem((prev) => prev || activeSemesterOf(sm)?.id || '');
    } catch (err) {
      toast('danger', `Gagal memuat data: ${err.message || err}`);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return topics.filter(
      (t) =>
        (!fClass || t.class_id === fClass) &&
        (!fSem || t.semester_id === fSem) &&
        (!needle || t.title.toLowerCase().includes(needle)),
    );
  }, [topics, fClass, fSem, q]);

  const className = (id) => (classes.find((c) => c.id === id) || {}).name || '-';
  const semesterOf = (id) => semesters.find((s) => s.id === id);

  async function handleDelete() {
    if (!confirm) return;
    setBusyDelete(true);
    try {
      await remove('topics', confirm.id);
      toast('success', `Topik "${confirm.title}" beserta RPPM/RPPH-nya dihapus`);
      setConfirm(null);
      await load();
    } catch (err) {
      toast('danger', `Gagal menghapus: ${err.message || err}`);
    } finally {
      setBusyDelete(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Topik & Modul Pembelajaran"
        subtitle={
          isKepsek
            ? 'Daftar topik tiap kelas — Kepala Sekolah hanya melihat detailnya; penyusunan topik dilakukan lewat menu Perencanaan.'
            : 'Satu topik berjalan minimal 1 bulan; RPPM dan RPPH disusun di dalam topik.'
        }
      >
        {!isKepsek && (
          <Button variant="primary" onClick={() => { setEditing(null); setShowForm(true); }}>
            <i className="bi bi-plus-lg" aria-hidden="true" /> Topik Baru
          </Button>
        )}
      </PageHeader>

      <Card className="mb-3">
        <Card.Body>
          <Row className="g-2 align-items-end">
            <Col md={4}>
              <Form.Label className="small text-muted mb-1">Kelas</Form.Label>
              <Form.Select value={fClass} onChange={(e) => setFClass(e.target.value)}>
                <option value="">Semua kelas</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Form.Select>
            </Col>
            <Col md={4}>
              <Form.Label className="small text-muted mb-1">Semester</Form.Label>
              <Form.Select value={fSem} onChange={(e) => setFSem(e.target.value)}>
                <option value="">Semua semester</option>
                {semesters.map((s) => (
                  <option key={s.id} value={s.id}>
                    {semesterLabel(s)}
                  </option>
                ))}
              </Form.Select>
            </Col>
            <Col md={4}>
              <Form.Label className="small text-muted mb-1">Cari judul</Form.Label>
              <Form.Control
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="mis. Alam Semesta"
              />
            </Col>
          </Row>
        </Card.Body>
      </Card>

      {loading ? (
        <Loading label="Memuat topik..." />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="Belum ada topik"
          hint={
            isKepsek
              ? 'Belum ada topik pada filter ini. Susun topik per bulan melalui menu Perencanaan.'
              : 'Buat topik pertama dengan tombol Topik Baru.'
          }
        >
          {!isKepsek && (
            <Button variant="primary" onClick={() => { setEditing(null); setShowForm(true); }}>
              <i className="bi bi-plus-lg" aria-hidden="true" /> Topik Baru
            </Button>
          )}
        </EmptyState>
      ) : (
        <Row className="g-3">
          {filtered.map((t) => {
            const weeks = rppm.filter((r) => r.topic_id === t.id).length;
            const days = t.end_date && t.start_date ? diffDays(t.start_date, t.end_date) : 0;
            return (
              <Col md={6} xl={4} key={t.id}>
                <Card className="link-card h-100">
                  <Card.Body className="d-flex flex-column">
                    <div className="d-flex justify-content-between align-items-start gap-2">
                      <h2 className="h6 fw-bold mb-1">{t.title}</h2>
                      <Badge bg="brand" className="text-white align-self-start">
                        {days + 1} hari
                      </Badge>
                    </div>
                    <div className="text-muted small mb-2">
                      {className(t.class_id)} - {semesterLabel(semesterOf(t.semester_id))}
                    </div>
                    <div className="text-muted small mb-2">
                      <i className="bi bi-calendar3 me-1" aria-hidden="true" />
                      {fmtShort(t.start_date)} s.d. {fmtShort(t.end_date)}
                    </div>
                    {(t.subtopics || []).slice(0, 3).map((s) => (
                      <Badge key={s} bg="light" text="dark" className="mb-1 me-1 fw-normal">
                        {s}
                      </Badge>
                    ))}
                    {(t.subtopics || []).length > 3 && (
                      <Badge bg="light" text="dark" className="mb-1 fw-normal">
                        +{t.subtopics.length - 3} sub-topik
                      </Badge>
                    )}
                    <div className="mt-auto pt-2 d-flex gap-2 flex-wrap">
                      <Link to={`/topik/${t.id}`} className="btn btn-sm btn-primary">
                        Detail / RPPM / RPPH
                      </Link>
                      {!isKepsek && (
                        <>
                          <Button
                            size="sm"
                            variant="outline-secondary"
                            onClick={() => { setEditing(t); setShowForm(true); }}
                          >
                            Ubah
                          </Button>
                          <Button
                            size="sm"
                            variant="outline-danger"
                            onClick={() => setConfirm(t)}
                          >
                            Hapus
                          </Button>
                        </>
                      )}
                    </div>
                    <div className="text-muted small mt-2">
                      {weeks} RPPM mingguan sudah dibuat
                    </div>
                  </Card.Body>
                </Card>
              </Col>
            );
          })}
        </Row>
      )}

      <Alert variant="light" className="small border mt-4">
        <i className="bi bi-info-circle text-brand me-1" aria-hidden="true" />
        Kepala sekolah dapat menyusun topik tiap bulan dalam satu semester melalui menu
        Perencanaan Semester; RPPM/RPPH tiap kelas dapat dilihat dari filter kelas di atas.
      </Alert>

      <TopicFormModal
        show={showForm}
        onHide={() => setShowForm(false)}
        onSaved={() => { setShowForm(false); load(); }}
        initial={editing}
        classes={classes}
        semesters={semesters}
        defaults={{ classId: fClass, semesterId: fSem }}
      />

      <ConfirmModal
        show={!!confirm}
        busy={busyDelete}
        title="Hapus topik"
        message={`Hapus topik "${confirm?.title}"? Seluruh RPPM dan RPPH pada topik ini juga akan terhapus.`}
        onCancel={() => setConfirm(null)}
        onConfirm={handleDelete}
      />
    </>
  );
}
