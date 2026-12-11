import { useEffect, useState } from 'react';
import Alert from 'react-bootstrap/Alert';
import Badge from 'react-bootstrap/Badge';
import Button from 'react-bootstrap/Button';
import Card from 'react-bootstrap/Card';
import Col from 'react-bootstrap/Col';
import Form from 'react-bootstrap/Form';
import Modal from 'react-bootstrap/Modal';
import Row from 'react-bootstrap/Row';
import Table from 'react-bootstrap/Table';
import { create, list, remove } from '../api/db';
import { useToast } from '../context/ToastContext';
import { ConfirmModal, Loading, PageHeader } from '../components/ui';
import TopicFormModal from '../components/TopicFormModal';
import { exportPlannerReport } from '../utils/pdf';
import { SCHOOL_NAME } from '../api/config';
import { activeSemesterOf, fmtShort, monthsBetween, semesterLabel } from '../utils/dates';

/**
 * Perencanaan Semester (Kepala Sekolah):
 * menyusun topik/modul untuk setiap bulan dalam rentang satu semester
 * dan mencetak laporan susunan topik per bulan (PDF).
 */
export default function Planner() {
  const toast = useToast();
  const [semesters, setSemesters] = useState([]);
  const [classes, setClasses] = useState([]);
  const [topics, setTopics] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);

  const [fSem, setFSem] = useState('');
  const [fClass, setFClass] = useState('');
  const [printBusy, setPrintBusy] = useState(false);

  const [showTopicForm, setShowTopicForm] = useState(false);
  const [formDefaults, setFormDefaults] = useState({});
  const [editing, setEditing] = useState(null);

  const [showSemModal, setShowSemModal] = useState(false);
  const [semForm, setSemForm] = useState({ year_label: '', term: '1', start_date: '', end_date: '' });
  const [semBusy, setSemBusy] = useState(false);

  const [confirm, setConfirm] = useState(null);
  const [busyDelete, setBusyDelete] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const [sm, cl, tp, pr] = await Promise.all([
        list('semesters'),
        list('classes'),
        list('topics', { order: 'start_date.asc' }),
        list('profiles'),
      ]);
      setSemesters(sm);
      setClasses(cl);
      setTopics(tp);
      setProfiles(pr);
      setFSem((prev) => prev || activeSemesterOf(sm)?.id || '');
      setFClass((prev) => prev || cl[0]?.id || '');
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
  const kelas = classes.find((c) => c.id === fClass);
  const semesterTopics = topics.filter((t) => t.semester_id === fSem);
  const classTopics = semesterTopics.filter((t) => t.class_id === fClass);
  const months = semester ? monthsBetween(semester.start_date, semester.end_date) : [];
  const kepsekName = (profiles.find((p) => p.role === 'kepsek') || {}).full_name || '';

  const overlap = (topic, month) => topic.start_date <= month.end && topic.end_date >= month.start;

  /** Rentang topik mengikuti bulan yang dipilih, dibatasi oleh rentang semester. */
  function addForMonth(month) {
    setEditing(null);
    setFormDefaults({
      classId: fClass,
      semesterId: fSem,
      start: month.start < semester.start_date ? semester.start_date : month.start,
      end: month.end > semester.end_date ? semester.end_date : month.end,
    });
    setShowTopicForm(true);
  }

  function editTopic(topic) {
    setEditing(topic);
    setFormDefaults({});
    setShowTopicForm(true);
  }

  async function handlePrint() {
    if (!semester) {
      toast('warning', 'Pilih semester terlebih dahulu');
      return;
    }
    setPrintBusy(true);
    try {
      await exportPlannerReport({
        school: SCHOOL_NAME,
        semesterLabel: semesterLabel(semester),
        classes,
        topics: semesterTopics,
        months,
        kepsekName,
      });
      toast('success', 'Susunan topik per bulan (PDF) berhasil dibuat');
    } catch (err) {
      toast('danger', `Gagal membuat PDF: ${err.message || err}`);
    } finally {
      setPrintBusy(false);
    }
  }

  async function addSemester(event) {
    event.preventDefault();
    if (!semForm.year_label.trim() || !semForm.start_date || !semForm.end_date) {
      toast('warning', 'Lengkapi tahun ajaran dan rentang tanggal semester');
      return;
    }
    setSemBusy(true);
    try {
      await create('semesters', {
        year_label: semForm.year_label.trim(),
        term: Number(semForm.term),
        start_date: semForm.start_date,
        end_date: semForm.end_date,
      });
      toast('success', 'Semester baru ditambahkan');
      setSemForm({ year_label: '', term: '1', start_date: '', end_date: '' });
      setShowSemModal(false);
      await load();
    } catch (err) {
      toast('danger', `Gagal menambah semester: ${err.message || err}`);
    } finally {
      setSemBusy(false);
    }
  }

  async function handleDelete() {
    if (!confirm?.target || !confirm?.table) return;
    setBusyDelete(true);
    try {
      await remove(confirm.table, confirm.target.id);
      toast('success', `${confirm.label} dihapus`);
      setConfirm(null);
      await load();
    } catch (err) {
      toast('danger', `Gagal menghapus: ${err.message || err}`);
    } finally {
      setBusyDelete(false);
    }
  }

  if (loading) return <Loading label="Memuat perencanaan semester..." />;

  return (
    <>
      <PageHeader
        title="Perencanaan Semester"
        subtitle="Susun topik/modul untuk setiap bulan dalam rentang satu semester, lalu cetak PDF-nya."
      >
        <Button variant="secondary" onClick={() => setShowSemModal(true)}>
          <i className="bi bi-gear" aria-hidden="true" /> Kelola Tahun Ajaran
        </Button>
        <Button variant="primary" onClick={handlePrint} disabled={printBusy || !semester}>
          {printBusy ? 'Menyusun PDF...' : <><i className="bi bi-printer me-1" aria-hidden="true" /> Cetak PDF Susunan Topik</>}
        </Button>
      </PageHeader>

      <Card className="mb-3">
        <Card.Body>
          <Row className="g-2 align-items-end">
            <Col md={6}>
              <Form.Label className="small text-muted mb-1">Semester</Form.Label>
              <Form.Select value={fSem} onChange={(e) => setFSem(e.target.value)}>
                {semesters.map((s) => (
                  <option key={s.id} value={s.id}>
                    {semesterLabel(s)} ({fmtShort(s.start_date)} - {fmtShort(s.end_date)})
                  </option>
                ))}
              </Form.Select>
            </Col>
            <Col md={6}>
              <Form.Label className="small text-muted mb-1">Kelas yang disusun</Form.Label>
              <Form.Select value={fClass} onChange={(e) => setFClass(e.target.value)}>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Form.Select>
            </Col>
          </Row>
        </Card.Body>
      </Card>

      {semester ? (
        <>
          <Row className="g-3 mb-3">
            {months.map((month) => {
              const monthTopics = classTopics.filter((t) => overlap(t, month));
              return (
                <Col md={6} xl={4} key={month.label}>
                  <Card className="h-100">
                    <Card.Header className="d-flex justify-content-between align-items-center">
                      <span className="fw-semibold small">{month.label}</span>
                      <Badge bg="light" text="dark">{monthTopics.length} topik</Badge>
                    </Card.Header>
                    <Card.Body>
                      {monthTopics.length === 0 && (
                        <div className="text-muted small mb-2">Belum ada topik pada bulan ini.</div>
                      )}
                      {monthTopics.map((t) => (
                        <div
                          key={`${month.label}-${t.id}`}
                          className="border rounded-3 p-2 mb-2 d-flex justify-content-between align-items-start gap-2"
                        >
                          <div className="w-min-0">
                            <div className="fw-semibold small">{t.title}</div>
                            <div className="text-muted small">
                              {fmtShort(t.start_date)} - {fmtShort(t.end_date)}
                            </div>
                          </div>
                          <div className="d-flex flex-column gap-1">
                            <Button size="sm" variant="outline-secondary" className="py-0 px-2" onClick={() => editTopic(t)}>
                              Ubah
                            </Button>
                            <Button
                              size="sm"
                              variant="outline-danger"
                              className="py-0 px-2"
                              onClick={() =>
                                setConfirm({
                                  table: 'topics',
                                  target: t,
                                  label: `Topik "${t.title}"`,
                                  message: `Hapus topik "${t.title}"? Seluruh RPPM dan RPPH pada topik ini juga akan terhapus.`,
                                })
                              }
                            >
                              Hapus
                            </Button>
                          </div>
                        </div>
                      ))}
                      <Button
                        size="sm"
                        variant="outline-primary"
                        onClick={() => addForMonth(month)}
                      >
                        <i className="bi bi-plus-lg" aria-hidden="true" /> Tambah Topik Bulan {month.label}
                      </Button>
                    </Card.Body>
                  </Card>
                </Col>
              );
            })}
          </Row>

          <Alert variant="light" className="small border">
            <i className="bi bi-info-circle text-brand me-1" aria-hidden="true" />
            Topik otomatis tampil pada bulan yang bersinggungan dengan rentang tanggalnya. Durasi
            minimal satu topik adalah 1 bulan (28 hari), jadi satu topik dapat mencakup beberapa
            bulan berturut. Gunakan <strong>Cetak PDF Susunan Topik</strong> untuk laporan matriks
            bulan x seluruh kelas dalam semester ini.
          </Alert>
        </>
      ) : (
        <Alert variant="info">Belum ada semester. Tambahkan lewat tombol Kelola Tahun Ajaran.</Alert>
      )}

      <TopicFormModal
        show={showTopicForm}
        onHide={() => setShowTopicForm(false)}
        onSaved={() => { setShowTopicForm(false); load(); }}
        initial={editing}
        classes={classes}
        semesters={semesters}
        defaults={formDefaults}
        hideDateFields
      />

      <Modal show={showSemModal} onHide={() => setShowSemModal(false)} centered>
        <Form onSubmit={addSemester}>
          <Modal.Header closeButton>
            <Modal.Title className="fs-6">Kelola Tahun Ajaran & Semester</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <div className="table-responsive mb-3">
              <Table size="sm" bordered className="mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Semester</th>
                    <th>Rentang</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {semesters.map((s) => (
                    <tr key={s.id}>
                      <td className="small">{semesterLabel(s)}</td>
                      <td className="small">{fmtShort(s.start_date)} - {fmtShort(s.end_date)}</td>
                      <td>
                        <Button
                          size="sm"
                          variant="outline-danger"
                          className="py-0 px-2"
                          onClick={() =>
                            setConfirm({
                              table: 'semesters',
                              target: s,
                              label: semesterLabel(s),
                              message: `Hapus ${semesterLabel(s)}? Seluruh topik pada semester ini juga akan terhapus.`,
                            })
                          }
                        >
                          Hapus
                        </Button>
                      </td>
                    </tr>
                  ))}
                  {semesters.length === 0 && (
                    <tr>
                      <td colSpan={3} className="small text-muted text-center">Belum ada semester.</td>
                    </tr>
                  )}
                </tbody>
              </Table>
            </div>
            <Row className="g-2">
              <Col md={5}>
                <Form.Group>
                  <Form.Label className="small">Tahun ajaran</Form.Label>
                  <Form.Control
                    size="sm"
                    value={semForm.year_label}
                    onChange={(e) => setSemForm((f) => ({ ...f, year_label: e.target.value }))}
                    placeholder="mis. 2027/2028"
                  />
                </Form.Group>
              </Col>
              <Col md={7}>
                <Form.Group>
                  <Form.Label className="small">Semester</Form.Label>
                  <Form.Select
                    size="sm"
                    value={semForm.term}
                    onChange={(e) => setSemForm((f) => ({ ...f, term: e.target.value }))}
                  >
                    <option value="1">1</option>
                    <option value="2">2</option>
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group>
                  <Form.Label className="small">Tanggal mulai</Form.Label>
                  <Form.Control
                    size="sm"
                    type="date"
                    required
                    value={semForm.start_date}
                    onChange={(e) => setSemForm((f) => ({ ...f, start_date: e.target.value }))}
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group>
                  <Form.Label className="small">Tanggal akhir</Form.Label>
                  <Form.Control
                    size="sm"
                    type="date"
                    required
                    value={semForm.end_date}
                    onChange={(e) => setSemForm((f) => ({ ...f, end_date: e.target.value }))}
                  />
                </Form.Group>
              </Col>
              <Col xs={12} className="d-flex justify-content-center">
                <Button type="submit" size="sm" variant="primary" disabled={semBusy}>
                  {semBusy ? 'Menyimpan...' : 'Tambah Semester'}
                </Button>
              </Col>
            </Row>
          </Modal.Body>
        </Form>
      </Modal>

      <ConfirmModal
        show={!!confirm}
        busy={busyDelete}
        title="Konfirmasi hapus"
        message={confirm?.message}
        onCancel={() => setConfirm(null)}
        onConfirm={handleDelete}
      />
    </>
  );
}
