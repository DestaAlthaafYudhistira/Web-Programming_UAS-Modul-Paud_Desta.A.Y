import { useEffect, useState } from 'react';
import Button from 'react-bootstrap/Button';
import Col from 'react-bootstrap/Col';
import Form from 'react-bootstrap/Form';
import Modal from 'react-bootstrap/Modal';
import Row from 'react-bootstrap/Row';
import { create, update } from '../api/db';
import { useToast } from '../context/ToastContext';
import { diffDays, fmtShort, todayISO } from '../utils/dates';

const MIN_DAYS = 28; // topik minimal 1 bulan (sekitar 4 minggu)

const emptyForm = {
  title: '',
  class_id: '',
  semester_id: '',
  subtopics: '',
  description: '',
  start_date: todayISO(),
  end_date: '',
};

/**
 * Modal buat/ubah Topik/Modul pembelajaran.
 * Dipakai di halaman Topik (guru) dan Perencanaan Semester (kepala sekolah).
 */
export default function TopicFormModal({
  show,
  onHide,
  onSaved,
  initial = null,
  classes = [],
  semesters = [],
  defaults = {},
}) {
  const toast = useToast();
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (show) {
      setForm(
        initial
          ? {
              title: initial.title || '',
              class_id: initial.class_id || '',
              semester_id: initial.semester_id || '',
              subtopics: (initial.subtopics || []).join('\n'),
              description: initial.description || '',
              start_date: initial.start_date || todayISO(),
              end_date: initial.end_date || '',
            }
          : {
              ...emptyForm,
              class_id: defaults.classId || classes[0]?.id || '',
              semester_id: defaults.semesterId || semesters[0]?.id || '',
              start_date: defaults.start || todayISO(),
              end_date: defaults.end || '',
            },
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, initial]);

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const duration = form.start_date && form.end_date ? diffDays(form.start_date, form.end_date) : 0;
  const tooShort = form.start_date && form.end_date && duration < MIN_DAYS;
  const invalid = !form.title.trim() || !form.class_id || !form.semester_id || !form.start_date || !form.end_date || tooShort;

  async function handleSubmit(event) {
    event.preventDefault();
    if (invalid) return;
    const payload = {
      title: form.title.trim(),
      class_id: form.class_id,
      semester_id: form.semester_id,
      subtopics: form.subtopics
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      description: form.description.trim(),
      start_date: form.start_date,
      end_date: form.end_date,
    };
    setBusy(true);
    try {
      if (initial?.id) {
        await update('topics', initial.id, payload);
        toast('success', 'Topik berhasil diperbarui');
      } else {
        await create('topics', payload);
        toast('success', 'Topik baru berhasil dibuat');
      }
      onSaved();
    } catch (err) {
      toast('danger', `Gagal menyimpan topik: ${err.message || err}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal show={show} onHide={onHide} centered size="lg">
      <Form onSubmit={handleSubmit}>
        <Modal.Header closeButton>
          <Modal.Title className="fs-6">
            {initial?.id ? 'Ubah Topik / Modul' : 'Topik / Modul Baru'}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Row className="g-3">
            <Col md={12}>
              <Form.Group>
                <Form.Label>Judul topik / modul</Form.Label>
                <Form.Control
                  value={form.title}
                  onChange={(e) => set('title', e.target.value)}
                  placeholder="mis. Alam Semesta"
                  required
                />
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group>
                <Form.Label>Kelas / Kelompok</Form.Label>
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
            <Col md={6}>
              <Form.Group>
                <Form.Label>Semester</Form.Label>
                <Form.Select value={form.semester_id} onChange={(e) => set('semester_id', e.target.value)} required>
                  <option value="">- pilih semester -</option>
                  {semesters.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.year_label} - Semester {s.term}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group>
                <Form.Label>Tanggal mulai</Form.Label>
                <Form.Control
                  type="date"
                  value={form.start_date}
                  onChange={(e) => set('start_date', e.target.value)}
                  required
                />
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group>
                <Form.Label>Tanggal selesai</Form.Label>
                <Form.Control
                  type="date"
                  value={form.end_date}
                  onChange={(e) => set('end_date', e.target.value)}
                  isInvalid={tooShort}
                  required
                />
                <Form.Control.Feedback type="invalid">
                  Durasi topik minimal 1 bulan (28 hari).
                </Form.Control.Feedback>
                <Form.Text className={tooShort ? 'text-danger' : 'text-muted'}>
                  {form.start_date && form.end_date
                    ? `Durasi: ${duration} hari - minimal 1 bulan (28 hari)`
                    : 'Topik berjalan minimal 1 bulan atau lebih'}
                </Form.Text>
              </Form.Group>
            </Col>
            <Col md={12}>
              <Form.Group>
                <Form.Label>Sub-topik (satu per baris)</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={4}
                  value={form.subtopics}
                  onChange={(e) => set('subtopics', e.target.value)}
                  placeholder={'mis.\nBenda Langit (matahari, bulan, bintang)\nSiang dan Malam\nCuaca\nGejala Alam (awan, pelangi, angin)'}
                />
              </Form.Group>
            </Col>
            <Col md={12}>
              <Form.Group>
                <Form.Label>Deskripsi / tujuan umum</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={3}
                  value={form.description}
                  onChange={(e) => set('description', e.target.value)}
                  placeholder="Tujuan umum topik, metode, kata kunci, dll."
                />
              </Form.Group>
            </Col>
          </Row>
        </Modal.Body>
        <Modal.Footer>
          <div className="small text-muted me-auto d-none d-md-block">
            {form.start_date && form.end_date && !tooShort && (
              <span>
                <i className="bi bi-check-circle text-success" aria-hidden="true" />{' '}
                {fmtShort(form.start_date)} s.d. {fmtShort(form.end_date)}
              </span>
            )}
          </div>
          <Button variant="secondary" onClick={onHide} disabled={busy}>
            Batal
          </Button>
          <Button type="submit" variant="primary" disabled={busy || invalid}>
            {busy ? 'Menyimpan...' : 'Simpan Topik'}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}
