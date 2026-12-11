import { useEffect, useMemo, useState } from 'react';
import Button from 'react-bootstrap/Button';
import Col from 'react-bootstrap/Col';
import Form from 'react-bootstrap/Form';
import Modal from 'react-bootstrap/Modal';
import Row from 'react-bootstrap/Row';
import { create, update } from '../api/db';
import { uploadPhoto } from '../api/storage';
import { useToast } from '../context/ToastContext';
import PhotoInput from './PhotoInput';
import { ASPECTS, fmtID, todayISO } from '../utils/dates';

/**
 * Modal buat/ubah Catatan Anekdot.
 * Guru memilih hari (tanggal) sendiri, memilih siswa dan aspek,
 * lalu melampirkan foto yang otomatis dikompresi sebelum disimpan.
 */
export default function AnekdotModal({
  show,
  onHide,
  onSaved,
  initial = null,
  classes = [],
  semesters = [],
  students = [],
  defaults = {},
  profile,
}) {
  const toast = useToast();
  const [form, setForm] = useState({
    date: todayISO(),
    class_id: '',
    student_id: '',
    aspect: 'motorik',
    description: '',
  });
  const [photos, setPhotos] = useState([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (show) {
      const base = initial || {
        date: defaults.date || todayISO(),
        class_id: defaults.classId || classes[0]?.id || '',
        student_id: '',
        aspect: 'motorik',
        description: '',
      };
      setForm({
        date: base.date,
        class_id: initial ? base.class_id : defaults.classId || classes[0]?.id || '',
        student_id: base.student_id || '',
        aspect: base.aspect || 'motorik',
        description: base.description || '',
      });
      setPhotos(
        initial ? (initial.photos || []).map((src) => ({ src, isNew: false })) : [],
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, initial]);

  const classStudents = useMemo(
    () => students.filter((s) => s.class_id === form.class_id),
    [students, form.class_id],
  );

  const set = (key, value) =>
    setForm((f) => ({
      ...f,
      [key]: value,
      ...(key === 'class_id' ? { student_id: '' } : {}),
    }));

  const invalid =
    !form.date || !form.class_id || !form.student_id || !form.description.trim();

  async function handleSubmit(event) {
    event.preventDefault();
    if (invalid) return;
    setBusy(true);
    try {
      // Unggah foto baru ke Supabase Storage; foto lama dipakai URL-nya.
      const storedPhotos = [];
      for (const item of photos) {
        if (item.isNew) {
          storedPhotos.push(await uploadPhoto(item.src));
        } else {
          storedPhotos.push(item.src);
        }
      }
      const payload = {
        class_id: form.class_id,
        student_id: form.student_id,
        date: form.date,
        aspect: form.aspect,
        description: form.description.trim(),
        photos: storedPhotos,
        created_by: profile?.id || null,
      };
      if (initial?.id) {
        await update('anecdotes', initial.id, payload);
        toast('success', 'Catatan anekdot diperbarui');
      } else {
        await create('anecdotes', payload);
        toast('success', `Catatan anekdot ${fmtID(form.date)} tersimpan`);
      }
      onSaved();
    } catch (err) {
      toast('danger', `Gagal menyimpan catatan: ${err.message || err}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal show={show} onHide={onHide} centered size="lg">
      <Form onSubmit={handleSubmit}>
        <Modal.Header closeButton>
          <Modal.Title className="fs-6">
            {initial?.id ? 'Ubah Catatan Anekdot' : 'Catatan Anekdot Baru'}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Row className="g-3">
            <Col md={4}>
              <Form.Group>
                <Form.Label>Hari / tanggal</Form.Label>
                <Form.Control
                  type="date"
                  value={form.date}
                  onChange={(e) => set('date', e.target.value)}
                  required
                />
                <Form.Text className="text-muted">{fmtID(form.date)}</Form.Text>
              </Form.Group>
            </Col>
            <Col md={4}>
              <Form.Group>
                <Form.Label>Kelas</Form.Label>
                <Form.Select value={form.class_id} onChange={(e) => set('class_id', e.target.value)} required>
                  <option value="">- pilih kelas -</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>
            </Col>
            <Col md={4}>
              <Form.Group>
                <Form.Label>Siswa</Form.Label>
                <Form.Select value={form.student_id} onChange={(e) => set('student_id', e.target.value)} required>
                  <option value="">- pilih siswa -</option>
                  {classStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.full_name}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>
            </Col>
            <Col md={12}>
              <Form.Group>
                <Form.Label>Aspek perkembangan</Form.Label>
                <div className="d-flex flex-wrap gap-2">
                  {ASPECTS.map((a) => (
                    <Form.Check
                      key={a.value}
                      type="radio"
                      id={`aspect-${a.value}`}
                      name="aspect"
                      label={a.label}
                      checked={form.aspect === a.value}
                      onChange={() => set('aspect', a.value)}
                      inline
                    />
                  ))}
                </div>
              </Form.Group>
            </Col>
            <Col md={12}>
              <Form.Group>
                <Form.Label>Catatan (deskripsi kejadian/penilaian)</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={4}
                  value={form.description}
                  onChange={(e) => set('description', e.target.value)}
                  placeholder="mis. Saat kegiatan membuat awan dari kertas tissue, anak dapat menggunting dan menempel dengan rapi..."
                  required
                />
              </Form.Group>
            </Col>
            <Col md={12}>
              <Form.Group>
                <Form.Label>Foto kegiatan</Form.Label>
                <PhotoInput photos={photos} onChange={setPhotos} max={6} />
              </Form.Group>
            </Col>
          </Row>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={onHide} disabled={busy}>
            Batal
          </Button>
          <Button type="submit" variant="primary" disabled={busy || invalid}>
            {busy ? 'Menyimpan...' : 'Simpan Catatan'}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}
