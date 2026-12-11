import { useEffect, useMemo, useState } from 'react';
import Alert from 'react-bootstrap/Alert';
import Badge from 'react-bootstrap/Badge';
import Button from 'react-bootstrap/Button';
import Card from 'react-bootstrap/Card';
import Col from 'react-bootstrap/Col';
import Form from 'react-bootstrap/Form';
import Image from 'react-bootstrap/Image';
import Modal from 'react-bootstrap/Modal';
import Row from 'react-bootstrap/Row';
import { useSearchParams } from 'react-router-dom';
import { list, remove } from '../api/db';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { ConfirmModal, EmptyState, Loading, PageHeader } from '../components/ui';
import AnekdotModal from '../components/AnekdotModal';
import {
  activeSemesterOf,
  aspectColor,
  aspectLabel,
  fmtID,
  semesterLabel,
} from '../utils/dates';

/**
 * Catatan Anekdot: guru memilih hari (tanggal), siswa, dan aspek,
 * lalu menyimpan catatan + foto kegiatan (otomatis dikompresi).
 */
export default function Anekdots() {
  const toast = useToast();
  const { profile, isKepsek } = useAuth(); // kepsek: hanya melihat (guru kelas yang mencatat)
  const [searchParams] = useSearchParams();

  const [classes, setClasses] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [students, setStudents] = useState([]);
  const [anecdotes, setAnecdotes] = useState([]);
  const [loading, setLoading] = useState(true);

  const [fClass, setFClass] = useState(searchParams.get('class_id') || '');
  const [fSem, setFSem] = useState('');
  const [fStudent, setFStudent] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [busyDelete, setBusyDelete] = useState(false);
  const [lightbox, setLightbox] = useState(null); // url foto yang diperbesar

  async function load() {
    setLoading(true);
    try {
      const [cl, sm, st, an] = await Promise.all([
        list('classes'),
        list('semesters'),
        list('students'),
        list('anecdotes', { order: 'date.desc' }),
      ]);
      setClasses(cl);
      setSemesters(sm);
      setStudents(st);
      setAnecdotes(an);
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

  const semester = semesters.find((s) => s.id === fSem);

  const filtered = useMemo(() => {
    return anecdotes.filter((a) => {
      if (fClass && a.class_id !== fClass) return false;
      if (fStudent && a.student_id !== fStudent) return false;
      if (semester && (a.date < semester.start_date || a.date > semester.end_date)) return false;
      return true;
    });
  }, [anecdotes, fClass, fStudent, semester]);

  const studentName = (id) => (students.find((s) => s.id === id) || {}).full_name || 'Siswa';
  const className = (id) => (classes.find((c) => c.id === id) || {}).name || '-';

  async function handleDelete() {
    if (!confirm) return;
    setBusyDelete(true);
    try {
      await remove('anecdotes', confirm.id);
      toast('success', 'Catatan anekdot dihapus');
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
        title="Catatan Anekdot"
        subtitle={
          isKepsek
            ? 'Rekap catatan perkembangan anak seluruh kelas — Kepala Sekolah hanya melihat detailnya.'
            : 'Catat perkembangan anak pada hari yang Anda pilih, lengkap dengan foto kegiatan.'
        }
      >
        {!isKepsek && (
          <Button variant="primary" onClick={() => { setEditing(null); setShowModal(true); }}>
            <i className="bi bi-plus-lg" aria-hidden="true" /> Catatan Baru
          </Button>
        )}
      </PageHeader>

      {isKepsek && (
        <Alert variant="light" className="small border d-flex gap-2 align-items-start">
          <i className="bi bi-eye text-brand mt-1" aria-hidden="true" />
          <div>
            Anda masuk sebagai <strong>Kepala Sekolah</strong>: halaman ini hanya untuk
            <strong> melihat</strong> catatan anekdot tiap kelas. Pembuatan dan perubahan
            catatan dilakukan oleh guru kelas masing-masing.
          </div>
        </Alert>
      )}

      <Card className="mb-3">
        <Card.Body>
          <Row className="g-2 align-items-end">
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
              <Form.Label className="small text-muted mb-1">Kelas</Form.Label>
              <Form.Select value={fClass} onChange={(e) => { setFClass(e.target.value); setFStudent(''); }}>
                <option value="">Semua kelas</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Form.Select>
            </Col>
            <Col md={4}>
              <Form.Label className="small text-muted mb-1">Siswa</Form.Label>
              <Form.Select value={fStudent} onChange={(e) => setFStudent(e.target.value)}>
                <option value="">Semua siswa</option>
                {students
                  .filter((s) => !fClass || s.class_id === fClass)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.full_name} ({className(s.class_id)})
                    </option>
                  ))}
              </Form.Select>
            </Col>
          </Row>
        </Card.Body>
      </Card>

      {loading ? (
        <Loading label="Memuat catatan anekdot..." />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="Belum ada catatan anekdot"
          hint={
            isKepsek
              ? 'Belum ada catatan pada filter ini. Catatan dibuat oleh guru kelas.'
              : 'Buat catatan pertama melalui tombol Catatan Baru.'
          }
        >
          {!isKepsek && (
            <Button variant="primary" onClick={() => { setEditing(null); setShowModal(true); }}>
              Catatan Baru
            </Button>
          )}
        </EmptyState>
      ) : (
        <Row className="g-3">
          {filtered.map((a) => (
            <Col md={6} xl={4} key={a.id}>
              <Card className="h-100">
                <Card.Body className="d-flex flex-column">
                  <div className="d-flex justify-content-between align-items-start gap-2 mb-1">
                    <div>
                      <div className="fw-bold">{studentName(a.student_id)}</div>
                      <div className="text-muted small">
                        <i className="bi bi-calendar-event me-1" aria-hidden="true" />
                        {fmtID(a.date)}
                      </div>
                    </div>
                    <Badge bg={aspectColor(a.aspect)} className="align-self-start">
                      {aspectLabel(a.aspect)}
                    </Badge>
                  </div>
                  <div className="small text-muted mb-2">{className(a.class_id)}</div>
                  <p className="small mb-2">{a.description}</p>
                  {(a.photos || []).length > 0 && (
                    <div className="d-flex flex-wrap gap-2 mb-2">
                      {(a.photos || []).slice(0, 4).map((src, i) => (
                        <img
                          key={i}
                          src={src}
                          alt={`Foto ${i + 1} - ${studentName(a.student_id)}`}
                          className="photo-thumb-sm anekdot-photo"
                          onClick={() => setLightbox(src)}
                          loading="lazy"
                        />
                      ))}
                      {(a.photos || []).length > 4 && (
                        <span className="small text-muted align-self-center">
                          +{a.photos.length - 4} foto
                        </span>
                      )}
                    </div>
                  )}
                  {!isKepsek && (
                    <div className="mt-auto d-flex gap-2">
                      <Button
                        size="sm"
                        variant="outline-secondary"
                        onClick={() => { setEditing(a); setShowModal(true); }}
                      >
                        Ubah
                      </Button>
                      <Button size="sm" variant="outline-danger" onClick={() => setConfirm(a)}>
                        Hapus
                      </Button>
                    </div>
                  )}
                </Card.Body>
              </Card>
            </Col>
          ))}
        </Row>
      )}

      <AnekdotModal
        show={showModal}
        onHide={() => setShowModal(false)}
        onSaved={() => { setShowModal(false); load(); }}
        initial={editing}
        classes={classes}
        semesters={semesters}
        students={students}
        defaults={{ classId: fClass, date: undefined }}
        profile={profile}
      />

      <ConfirmModal
        show={!!confirm}
        busy={busyDelete}
        title="Hapus catatan anekdot"
        message={`Hapus catatan anekdot ${confirm ? studentName(confirm.student_id) : ''} tanggal ${confirm ? fmtID(confirm.date) : ''}?`}
        onCancel={() => setConfirm(null)}
        onConfirm={handleDelete}
      />

      <Modal show={!!lightbox} onHide={() => setLightbox(null)} size="lg" centered>
        <Modal.Body className="p-2 text-center">
          {lightbox && <Image src={lightbox} alt="Foto kegiatan" fluid rounded />}
        </Modal.Body>
      </Modal>
    </>
  );
}
