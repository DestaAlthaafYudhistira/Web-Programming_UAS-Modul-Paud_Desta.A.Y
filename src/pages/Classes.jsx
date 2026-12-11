import { useEffect, useState } from 'react';
import Badge from 'react-bootstrap/Badge';
import Button from 'react-bootstrap/Button';
import Card from 'react-bootstrap/Card';
import Col from 'react-bootstrap/Col';
import Form from 'react-bootstrap/Form';
import Modal from 'react-bootstrap/Modal';
import Row from 'react-bootstrap/Row';
import Table from 'react-bootstrap/Table';
import { useNavigate, useParams } from 'react-router-dom';
import { create, list, remove, update } from '../api/db';
import { useToast } from '../context/ToastContext';
import { ConfirmModal, Loading, PageHeader } from '../components/ui';
import { fmtShort, todayISO } from '../utils/dates';

const emptyClass = { name: '', code: '', age_group: '', description: '' };
const emptyStudent = { full_name: '', nickname: '', birth_date: '', parent_name: '' };

/**
 * Kelas & Siswa (Kepala Sekolah):
 * kelola kelas (mis. Kelompok A / B) dan data siswa,
 * serta menuju topik/RPPM/RPPH tiap kelas secara detail.
 */
export default function Classes() {
  const toast = useToast();
  const navigate = useNavigate();
  const { id: classId } = useParams();

  const [classes, setClasses] = useState([]);
  const [students, setStudents] = useState([]);
  const [topics, setTopics] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showClassModal, setShowClassModal] = useState(false);
  const [classForm, setClassForm] = useState(emptyClass);
  const [editingClass, setEditingClass] = useState(null);
  const [classBusy, setClassBusy] = useState(false);

  const [showStudentModal, setShowStudentModal] = useState(false);
  const [studentForm, setStudentForm] = useState(emptyStudent);
  const [studentClassId, setStudentClassId] = useState('');
  const [editingStudent, setEditingStudent] = useState(null);
  const [studentBusy, setStudentBusy] = useState(false);

  const [confirm, setConfirm] = useState(null);
  const [busyDelete, setBusyDelete] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const [cl, st, tp, pr] = await Promise.all([
        list('classes'),
        list('students'),
        list('topics'),
        list('profiles'),
      ]);
      setClasses(cl);
      setStudents(st);
      setTopics(tp);
      setProfiles(pr);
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

  const today = todayISO();

  function openNewClass() {
    setEditingClass(null);
    setClassForm(emptyClass);
    setShowClassModal(true);
  }

  function openEditClass(c) {
    setEditingClass(c);
    setClassForm({
      name: c.name || '',
      code: c.code || '',
      age_group: c.age_group || '',
      description: c.description || '',
    });
    setShowClassModal(true);
  }

  async function saveClass(event) {
    event.preventDefault();
    if (!classForm.name.trim()) {
      toast('warning', 'Nama kelas wajib diisi');
      return;
    }
    setClassBusy(true);
    try {
      if (editingClass?.id) {
        await update('classes', editingClass.id, classForm);
        toast('success', 'Kelas diperbarui');
      } else {
        await create('classes', classForm);
        toast('success', 'Kelas baru ditambahkan');
      }
      setShowClassModal(false);
      await load();
    } catch (err) {
      toast('danger', `Gagal menyimpan kelas: ${err.message || err}`);
    } finally {
      setClassBusy(false);
    }
  }

  function openNewStudent(classId) {
    setEditingStudent(null);
    setStudentClassId(classId);
    setStudentForm(emptyStudent);
    setShowStudentModal(true);
  }

  function openEditStudent(s) {
    setEditingStudent(s);
    setStudentClassId(s.class_id);
    setStudentForm({
      full_name: s.full_name || '',
      nickname: s.nickname || '',
      birth_date: s.birth_date || '',
      parent_name: s.parent_name || '',
    });
    setShowStudentModal(true);
  }

  async function saveStudent(event) {
    event.preventDefault();
    if (!studentForm.full_name.trim() || !studentClassId) {
      toast('warning', 'Lengkapi nama siswa dan kelasnya');
      return;
    }
    setStudentBusy(true);
    try {
      const payload = { ...studentForm, class_id: studentClassId };
      if (editingStudent?.id) {
        await update('students', editingStudent.id, payload);
        toast('success', 'Data siswa diperbarui');
      } else {
        await create('students', payload);
        toast('success', 'Siswa baru ditambahkan');
      }
      setShowStudentModal(false);
      await load();
    } catch (err) {
      toast('danger', `Gagal menyimpan siswa: ${err.message || err}`);
    } finally {
      setStudentBusy(false);
    }
  }

  async function handleDelete() {
    if (!confirm?.target || !confirm?.table) return;
    setBusyDelete(true);
    try {
      await remove(confirm.table, confirm.target.id);
      toast('success', `${confirm.label} dihapus`);
      setConfirm(null);
      if (confirm.table === 'classes') navigate('/kelas');
      await load();
    } catch (err) {
      toast('danger', `Gagal menghapus: ${err.message || err}`);
    } finally {
      setBusyDelete(false);
    }
  }

  if (loading) return <Loading label="Memuat kelas & siswa..." />;

  const selectedClass = classes.find((kelas) => kelas.id === classId);
  const selectedStudents = students.filter((student) => student.class_id === classId);
  const selectedTopics = topics.filter((topic) => topic.class_id === classId);
  const selectedTeachers = profiles.filter(
    (profile) => profile.role === 'guru' && profile.class_id === classId,
  );
  const selectedActiveTopics = selectedTopics.filter(
    (topic) => topic.start_date <= today && today <= topic.end_date,
  );

  return (
    <>
      <PageHeader
        title={selectedClass ? selectedClass.name : 'Kelas & Siswa'}
        subtitle={
          selectedClass
            ? 'Detail kelas, topik pembelajaran, guru pengampu, dan daftar siswa.'
            : 'Pilih kelas untuk melihat detail dan daftar siswanya.'
        }
      >
        {selectedClass ? (
          <>
            <Button variant="outline-secondary" onClick={() => navigate('/kelas')}>
              <i className="bi bi-arrow-left me-1" aria-hidden="true" />
              Kembali ke Kelas
            </Button>
            <Button variant="outline-secondary" onClick={() => openEditClass(selectedClass)}>
              Ubah Kelas
            </Button>
            <Button variant="primary" onClick={() => openNewStudent(selectedClass.id)}>
              <i className="bi bi-person-plus me-1" aria-hidden="true" />
              Tambah Siswa
            </Button>
            <Button
              variant="outline-danger"
              onClick={() =>
                setConfirm({
                  table: 'classes',
                  target: selectedClass,
                  label: `Kelas ${selectedClass.name}`,
                  message: `Hapus kelas ${selectedClass.name}? Topik, RPPM, RPPH, siswa, dan catatan anekdot pada kelas ini juga akan terhapus.`,
                })
              }
            >
              Hapus Kelas
            </Button>
          </>
        ) : (
          <Button variant="primary" onClick={openNewClass}>
            <i className="bi bi-plus-lg" aria-hidden="true" /> Kelas Baru
          </Button>
        )}
      </PageHeader>

      {selectedClass ? (
        <>
          <Row className="g-3 mb-3">
            <Col lg={4}>
              <Card className="h-100">
                <Card.Header className="fw-semibold">Informasi Kelas</Card.Header>
                <Card.Body>
                  <div className="mb-3">
                    <div className="small text-muted">Nama kelas</div>
                    <div className="fw-semibold">{selectedClass.name}</div>
                  </div>
                  <div className="mb-3">
                    <div className="small text-muted">Kode</div>
                    <div>{selectedClass.code || '-'}</div>
                  </div>
                  <div className="mb-3">
                    <div className="small text-muted">Rentang usia</div>
                    <div>{selectedClass.age_group || '-'}</div>
                  </div>
                  <div>
                    <div className="small text-muted">Keterangan</div>
                    <div>{selectedClass.description || '-'}</div>
                  </div>
                </Card.Body>
              </Card>
            </Col>
            <Col lg={8}>
              <Card className="h-100">
                <Card.Header className="fw-semibold">Topik Pembelajaran</Card.Header>
                <Card.Body>
                  {selectedTopics.length ? (
                    <div className="d-grid gap-2">
                      {selectedTopics.map((topic) => {
                        const isActive = topic.start_date <= today && today <= topic.end_date;
                        const isUpcoming = today < topic.start_date;
                        return (
                          <div
                            key={topic.id}
                            className="border rounded-3 p-2 d-flex flex-wrap justify-content-between align-items-center gap-2"
                          >
                            <div>
                              <div className="fw-semibold">{topic.title}</div>
                              <div className="text-muted small">
                                {fmtShort(topic.start_date)} - {fmtShort(topic.end_date)}
                              </div>
                            </div>
                            <div className="d-flex align-items-center gap-2">
                              <Badge bg={isActive ? 'success' : isUpcoming ? 'info' : 'secondary'}>
                                {isActive ? 'Berjalan' : isUpcoming ? 'Akan datang' : 'Selesai'}
                              </Badge>
                              <Button
                                size="sm"
                                variant="outline-primary"
                                onClick={() => navigate(`/topik/${topic.id}`)}
                              >
                                Detail RPPM/RPPH
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="small text-muted">Belum ada topik di kelas ini.</div>
                  )}
                </Card.Body>
              </Card>
            </Col>
            <Col xs={12}>
              <Card>
                <Card.Header className="fw-semibold">Guru Pengampu</Card.Header>
                <Card.Body>
                  {selectedTeachers.length ? (
                    <div className="d-flex flex-wrap gap-2">
                      {selectedTeachers.map((teacher) => (
                        <Badge
                          key={teacher.id}
                          bg={teacher.is_active === false ? 'secondary' : 'info'}
                          text="dark"
                        >
                          <i className="bi bi-person-badge me-1" aria-hidden="true" />
                          {teacher.full_name}
                          {teacher.is_active === false ? ' (nonaktif)' : ''}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <div className="small text-muted">Belum ada guru yang ditugaskan.</div>
                  )}
                </Card.Body>
              </Card>
            </Col>
          </Row>

          <Card>
            <Card.Header className="fw-semibold">
              Daftar Siswa ({selectedStudents.length})
            </Card.Header>
            <Card.Body>
              <Table responsive size="sm" bordered className="mb-2">
                <thead className="table-light">
                  <tr>
                    <th>Nama</th>
                    <th>Panggilan</th>
                    <th>Lahir</th>
                    <th>Orang tua</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {selectedStudents.map((student) => (
                    <tr key={student.id}>
                      <td className="small">{student.full_name}</td>
                      <td className="small">{student.nickname || '-'}</td>
                      <td className="small">
                        {student.birth_date ? fmtShort(student.birth_date) : '-'}
                      </td>
                      <td className="small">{student.parent_name || '-'}</td>
                      <td className="text-nowrap">
                        <Button
                          size="sm"
                          variant="outline-secondary"
                          className="py-0 px-2 me-1"
                          onClick={() => openEditStudent(student)}
                        >
                          Ubah
                        </Button>
                        <Button
                          size="sm"
                          variant="outline-danger"
                          className="py-0 px-2"
                          onClick={() =>
                            setConfirm({
                              table: 'students',
                              target: student,
                              label: `Siswa ${student.full_name}`,
                              message: `Hapus siswa ${student.full_name}? Catatan anekdot milik siswa ini juga akan terhapus.`,
                            })
                          }
                        >
                          Hapus
                        </Button>
                      </td>
                    </tr>
                  ))}
                  {selectedStudents.length === 0 && (
                    <tr>
                      <td colSpan={5} className="small text-muted text-center">
                        Belum ada siswa di kelas ini.
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
            </Card.Body>
          </Card>
        </>
      ) : classId ? (
        <Card className="card-body text-center text-muted py-5">
          Kelas tidak ditemukan.
        </Card>
      ) : (
        <Row className="g-3">
          {classes.map((kelas) => {
            const classStudents = students.filter((student) => student.class_id === kelas.id);
            const classTopics = topics.filter((topic) => topic.class_id === kelas.id);
            const activeCount = classTopics.filter(
              (topic) => topic.start_date <= today && today <= topic.end_date,
            ).length;
            const classTeachers = profiles.filter(
              (profile) => profile.role === 'guru' && profile.class_id === kelas.id,
            );
            return (
              <Col md={6} key={kelas.id}>
                <Card
                  className="h-100"
                  role="link"
                  tabIndex={0}
                  aria-label={`Buka detail ${kelas.name}`}
                  style={{ cursor: 'pointer' }}
                  onClick={() => navigate(`/kelas/${kelas.id}`)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      navigate(`/kelas/${kelas.id}`);
                    }
                  }}
                >
                  <Card.Body>
                    <Card.Title className="mb-3">{kelas.name}</Card.Title>
                    <div className="d-flex flex-wrap gap-2 mb-3">
                      <Badge bg="light" text="dark">{classStudents.length} siswa</Badge>
                      <Badge bg="light" text="dark">{classTopics.length} topik</Badge>
                      <Badge bg={activeCount ? 'success' : 'secondary'}>
                        {activeCount} topik berjalan
                      </Badge>
                    </div>
                    <div className="small text-muted">Guru pengampu</div>
                    <div className="fw-semibold">
                      {classTeachers.length
                        ? classTeachers.map((teacher) => teacher.full_name).join(', ')
                        : 'Belum ditugaskan'}
                    </div>
                  </Card.Body>
                </Card>
              </Col>
            );
          })}
          {classes.length === 0 && (
            <Col>
              <Card className="card-body text-center text-muted py-5">
                Belum ada kelas. Tambahkan kelas baru (mis. Kelompok Bermain A dan B).
              </Card>
            </Col>
          )}
        </Row>
      )}

      {/* Modal kelas */}
      <Modal show={showClassModal} onHide={() => setShowClassModal(false)} centered>
        <Form onSubmit={saveClass}>
          <Modal.Header closeButton>
            <Modal.Title className="fs-6">
              {editingClass ? 'Ubah Kelas' : 'Kelas Baru'}
            </Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <Row className="g-3">
              <Col md={8}>
                <Form.Group>
                  <Form.Label>Nama kelas</Form.Label>
                  <Form.Control
                    value={classForm.name}
                    onChange={(e) => setClassForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="mis. Kelompok Bermain A"
                    required
                  />
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group>
                  <Form.Label>Kode</Form.Label>
                  <Form.Control
                    value={classForm.code}
                    onChange={(e) => setClassForm((f) => ({ ...f, code: e.target.value }))}
                    placeholder="mis. A"
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group>
                  <Form.Label>Rentang usia</Form.Label>
                  <Form.Control
                    value={classForm.age_group}
                    onChange={(e) => setClassForm((f) => ({ ...f, age_group: e.target.value }))}
                    placeholder="mis. 2-4 tahun"
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group>
                  <Form.Label>Keterangan</Form.Label>
                  <Form.Control
                    value={classForm.description}
                    onChange={(e) => setClassForm((f) => ({ ...f, description: e.target.value }))}
                    placeholder="mis. Kelompok pagi"
                  />
                </Form.Group>
              </Col>
            </Row>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowClassModal(false)} disabled={classBusy}>
              Batal
            </Button>
            <Button type="submit" variant="primary" disabled={classBusy}>
              {classBusy ? 'Menyimpan...' : 'Simpan'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* Modal siswa */}
      <Modal show={showStudentModal} onHide={() => setShowStudentModal(false)} centered>
        <Form onSubmit={saveStudent}>
          <Modal.Header closeButton>
            <Modal.Title className="fs-6">
              {editingStudent ? 'Ubah Siswa' : 'Siswa Baru'}
            </Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <Row className="g-3">
              <Col md={12}>
                <Form.Group>
                  <Form.Label>Nama lengkap</Form.Label>
                  <Form.Control
                    value={studentForm.full_name}
                    onChange={(e) => setStudentForm((f) => ({ ...f, full_name: e.target.value }))}
                    placeholder="mis. Aisyah Ramadhani"
                    required
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group>
                  <Form.Label>Nama panggilan</Form.Label>
                  <Form.Control
                    value={studentForm.nickname}
                    onChange={(e) => setStudentForm((f) => ({ ...f, nickname: e.target.value }))}
                    placeholder="mis. Aisyah"
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group>
                  <Form.Label>Tanggal lahir</Form.Label>
                  <Form.Control
                    type="date"
                    value={studentForm.birth_date}
                    onChange={(e) => setStudentForm((f) => ({ ...f, birth_date: e.target.value }))}
                  />
                </Form.Group>
              </Col>
              <Col md={12}>
                <Form.Group>
                  <Form.Label>Nama orang tua</Form.Label>
                  <Form.Control
                    value={studentForm.parent_name}
                    onChange={(e) => setStudentForm((f) => ({ ...f, parent_name: e.target.value }))}
                    placeholder="mis. Ibu Ramadhani"
                  />
                </Form.Group>
              </Col>
              <Col md={12}>
                <Form.Group>
                  <Form.Label>Kelas</Form.Label>
                  <Form.Select
                    value={studentClassId}
                    onChange={(e) => setStudentClassId(e.target.value)}
                    required
                  >
                    <option value="">- pilih kelas -</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>
            </Row>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowStudentModal(false)} disabled={studentBusy}>
              Batal
            </Button>
            <Button type="submit" variant="primary" disabled={studentBusy}>
              {studentBusy ? 'Menyimpan...' : 'Simpan'}
            </Button>
          </Modal.Footer>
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
