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
import { list } from '../api/db';
import { deleteTeacher, listTeachers, saveTeacher, setTeacherActive } from '../api/teachers';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ConfirmModal, EmptyState, Loading, PageHeader } from '../components/ui';

const emptyTeacher = { full_name: '', email: '', phone: '', class_id: '', is_active: true };

/**
 * Data Guru (Kepala Sekolah):
 * daftarkan biodata guru (nama, email, telepon) dan kelas tempat mengajar.
 * Guru yang terdaftar di sini bisa login dengan kode OTP ke emailnya,
 * dan hanya melihat data kelasnya sendiri.
 */
export default function Teachers() {
  const toast = useToast();
  const { profile } = useAuth();

  const [teachers, setTeachers] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyTeacher);
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);

  const [confirm, setConfirm] = useState(null); // { teacher, action: 'delete' | 'deactivate' }
  const [busyConfirm, setBusyConfirm] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const [t, c] = await Promise.all([listTeachers(), list('classes')]);
      setTeachers(t);
      setClasses(c);
    } catch (err) {
      toast('danger', `Gagal memuat data guru: ${err.message || err}`);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const className = (id) => (classes.find((c) => c.id === id) || {}).name || '-';
  const normalizedSearch = searchQuery.trim().toLowerCase();
  const filteredTeachers = teachers.filter((teacher) =>
    [
      teacher.full_name,
      teacher.email,
      teacher.phone,
      className(teacher.class_id),
      teacher.is_active === false ? 'nonaktif' : 'aktif',
    ].some((value) => String(value || '').toLowerCase().includes(normalizedSearch)),
  );

  function openNew() {
    setEditing(null);
    setForm(emptyTeacher);
    setShowForm(true);
  }

  function openEdit(t) {
    setEditing(t);
    setForm({
      full_name: t.full_name || '',
      email: t.email || '',
      phone: t.phone || '',
      class_id: t.class_id || '',
      is_active: t.is_active !== false,
    });
    setShowForm(true);
  }

  async function handleSave(event) {
    event.preventDefault();
    const email = String(form.email || '').trim().toLowerCase();
    if (email === String(profile?.email || '').trim().toLowerCase()) {
      toast('warning', 'Email tersebut digunakan akun Kepala Sekolah. Gunakan email guru yang berbeda.');
      return;
    }
    if (teachers.some((teacher) => teacher.id !== editing?.id
      && String(teacher.email || '').trim().toLowerCase() === email)) {
      toast('warning', 'Email tersebut sudah digunakan guru lain. Gunakan email yang berbeda.');
      return;
    }
    setBusy(true);
    try {
      const saved = await saveTeacher({ ...form, id: editing?.id || null });
      toast('success', editing ? 'Biodata guru diperbarui' : `Guru baru terdaftar. ${saved?.email || form.email} kini bisa login dengan kode OTP.`);
      setShowForm(false);
      await load();
    } catch (err) {
      toast('danger', err.message || 'Gagal menyimpan guru.');
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirm() {
    if (!confirm?.teacher) return;
    setBusyConfirm(true);
    try {
      const t = confirm.teacher;
      if (confirm.action === 'delete') {
        await deleteTeacher(t.id);
        toast('success', `Guru ${t.full_name} dihapus`);
      } else {
        await setTeacherActive(t.id, false);
        toast('success', `Login guru ${t.full_name} dinonaktifkan`);
      }
      setConfirm(null);
      await load();
    } catch (err) {
      toast('danger', err.message || 'Gagal memproses.');
    } finally {
      setBusyConfirm(false);
    }
  }

  async function handleActivate(t) {
    try {
      await setTeacherActive(t.id, true);
      toast('success', `Login guru ${t.full_name} diaktifkan kembali`);
      await load();
    } catch (err) {
      toast('danger', err.message || 'Gagal mengaktifkan guru.');
    }
  }

  if (loading) return <Loading label="Memuat data guru..." />;

  return (
    <>
      <PageHeader
        title="Data Guru"
        subtitle="Daftarkan biodata guru dan kelasnya. Guru terdaftar login dengan kode OTP ke emailnya, dan hanya melihat data kelasnya sendiri."
      >
        <Button variant="primary" onClick={openNew}>
          <i className="bi bi-person-plus" aria-hidden="true" /> Guru Baru
        </Button>
      </PageHeader>

      <Alert variant="light" className="border small d-flex gap-2 align-items-start">
        <i className="bi bi-info-circle text-primary mt-1" aria-hidden="true" />
        <div>
          <strong>Alur login guru:</strong> guru memasukkan email yang terdaftar di halaman
          ini, sistem mengirim kode OTP 6 digit ke emailnya, guru memasukkan kode, lalu
          masuk. Email yang belum Anda daftarkan tidak akan menerima kode.
        </div>
      </Alert>

      {teachers.length === 0 ? (
        <EmptyState
          title="Belum ada guru terdaftar"
          hint="Tambahkan guru beserta email dan kelas yang diampunya. Guru hanya bisa melihat topik, RPPM/RPPH, siswa, dan catatan anekdot kelasnya."
        />
      ) : (
        <>
          <Form.Group className="mb-3">
            <Form.Label className="visually-hidden">Cari guru</Form.Label>
            <Form.Control
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Cari nama, email, telepon, kelas, atau status guru..."
              aria-label="Cari guru"
            />
          </Form.Group>
          <Card>
            <Card.Body className="p-0">
              <Table responsive hover className="mb-0 align-middle">
                <thead className="table-light">
                  <tr>
                    <th>Nama</th>
                    <th>Email (untuk OTP)</th>
                    <th>Telepon</th>
                    <th>Kelas</th>
                    <th>Status</th>
                    <th className="text-end">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTeachers.map((t) => (
                    <tr key={t.id}>
                      <td className="fw-semibold small">{t.full_name}</td>
                      <td className="small">{t.email || '-'}</td>
                      <td className="small">{t.phone || '-'}</td>
                      <td>
                        <Badge bg="secondary">{className(t.class_id)}</Badge>
                      </td>
                      <td>
                        {t.is_active === false ? (
                          <Badge bg="danger">Nonaktif</Badge>
                        ) : (
                          <Badge bg="success">Aktif</Badge>
                        )}
                      </td>
                      <td className="text-end text-nowrap">
                        <Button size="sm" variant="outline-secondary" className="py-0 px-2 me-1" onClick={() => openEdit(t)}>
                          Ubah
                        </Button>
                        {t.is_active === false ? (
                          <Button size="sm" variant="outline-success" className="py-0 px-2 me-1" onClick={() => handleActivate(t)}>
                            Aktifkan
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline-warning"
                            className="py-0 px-2 me-1"
                            onClick={() =>
                              setConfirm({ teacher: t, action: 'deactivate', message: `Nonaktifkan login guru ${t.full_name}? Guru ini tidak bisa masuk sampai diaktifkan kembali.` })
                            }
                          >
                            Nonaktifkan
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline-danger"
                          className="py-0 px-2"
                          onClick={() =>
                            setConfirm({ teacher: t, action: 'delete', message: `Hapus guru ${t.full_name}? Guru ini tidak bisa login lagi dan biodatanya hilang permanen.` })
                          }
                        >
                          Hapus
                        </Button>
                      </td>
                    </tr>
                  ))}
                  {filteredTeachers.length === 0 && (
                    <tr>
                      <td colSpan={6} className="text-center text-muted py-4">
                        Tidak ada guru yang cocok dengan pencarian.
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
            </Card.Body>
          </Card>
        </>
      )}

      <Row className="mt-2">
        <Col>
          <p className="text-muted small mb-0">
            <i className="bi bi-shield-lock me-1" aria-hidden="true" />
            Menampilkan {filteredTeachers.length} dari {teachers.length} guru; {teachers.filter((t) => t.is_active !== false).length} aktif.
            Kelas menentukan topik, siswa, dan catatan anekdot yang bisa dilihat guru.
          </p>
        </Col>
      </Row>

      {/* Modal biodata guru */}
      <Modal show={showForm} onHide={() => setShowForm(false)} centered>
        <Form onSubmit={handleSave}>
          <Modal.Header closeButton>
            <Modal.Title className="fs-6">{editing ? 'Ubah Biodata Guru' : 'Guru Baru'}</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <Row className="g-3">
              <Col md={12}>
                <Form.Group>
                  <Form.Label>Nama lengkap</Form.Label>
                  <Form.Control
                    value={form.full_name}
                    onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))}
                    placeholder="mis. Munik Rahayu"
                    required
                  />
                </Form.Group>
              </Col>
              <Col md={12}>
                <Form.Group>
                  <Form.Label>Email (untuk login OTP)</Form.Label>
                  <Form.Control
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                    placeholder="guru@paudlily.id"
                    autoComplete="off"
                    required
                  />
                  <Form.Text className="text-muted small d-block mt-1">
                    Kode OTP login dikirim ke email ini. Email harus berbeda dari akun Kepala Sekolah dan guru lain.
                  </Form.Text>
                </Form.Group>
              </Col>
              <Col md={12}>
                <Form.Group>
                  <Form.Label>Nomor telepon</Form.Label>
                  <Form.Control
                    value={form.phone}
                    onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                    placeholder="mis. 0812-1111-2222"
                  />
                </Form.Group>
              </Col>
              <Col md={12}>
                <Form.Group>
                  <Form.Label>Kelas yang diajar</Form.Label>
                  <Form.Select
                    value={form.class_id}
                    onChange={(e) => setForm((f) => ({ ...f, class_id: e.target.value }))}
                    required
                  >
                    <option value="">- pilih kelas -</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.code})
                      </option>
                    ))}
                  </Form.Select>
                  <Form.Text className="text-muted small d-block mt-1">
                    Guru hanya bisa melihat data kelas ini.
                  </Form.Text>
                </Form.Group>
              </Col>
              <Col md={12}>
                <Form.Check
                  type="switch"
                  id="teacher-active"
                  label="Guru aktif (boleh login)"
                  checked={form.is_active}
                  onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
                />
              </Col>
            </Row>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowForm(false)} disabled={busy}>
              Batal
            </Button>
            <Button type="submit" variant="primary" disabled={busy}>
              {busy ? 'Menyimpan...' : 'Simpan'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      <ConfirmModal
        show={!!confirm}
        busy={busyConfirm}
        title={confirm?.action === 'delete' ? 'Hapus guru' : 'Nonaktifkan login guru'}
        message={confirm?.message}
        confirmLabel={confirm?.action === 'delete' ? 'Ya, hapus' : 'Ya, nonaktifkan'}
        onCancel={() => setConfirm(null)}
        onConfirm={handleConfirm}
      />
    </>
  );
}
