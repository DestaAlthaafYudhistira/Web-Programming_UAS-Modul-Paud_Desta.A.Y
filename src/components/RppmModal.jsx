import { useEffect, useState } from 'react';
import Button from 'react-bootstrap/Button';
import Col from 'react-bootstrap/Col';
import Form from 'react-bootstrap/Form';
import Modal from 'react-bootstrap/Modal';
import Row from 'react-bootstrap/Row';
import { update } from '../api/db';
import { useToast } from '../context/ToastContext';
import { DAY_NAMES } from '../utils/dates';
import { cleanList, joinLines, splitLines } from '../utils/text';
import MultiInput from './MultiInput';

/**
 * Modal ubah RPPM (rencana pembelajaran mingguan) pada satu minggu.
 * Minggu dibuat otomatis dari rentang topik; guru mengisi fokus sub-tema,
 * tujuan pembelajaran, dan rencana kegiatan per hari (Senin-Kamis).
 * Tujuan pembelajaran dan kegiatan tiap hari memakai MultiInput:
 * setiap item punya kolom sendiri, bisa ditambah/dihapus per baris.
 * Format simpan tidak berubah (tujuan = array, kegiatan = teks berbaris).
 */
export default function RppmModal({ show, onHide, onSaved, week }) {
  const toast = useToast();
  const [form, setForm] = useState({ subtheme: '', learning_goals: [], activities: {} });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (show && week) {
      const activities = {};
      DAY_NAMES.forEach((d) => {
        activities[d] = splitLines((week.activities || {})[d]);
      });
      setForm({
        subtheme: week.subtheme || '',
        learning_goals: [...(week.learning_goals || [])],
        activities,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, week]);

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const setDay = (day, value) =>
    setForm((f) => ({ ...f, activities: { ...f.activities, [day]: value } }));

  async function handleSubmit(event) {
    event.preventDefault();
    if (!week?.id) return;
    setBusy(true);
    try {
      await update('rppm', week.id, {
        subtheme: form.subtheme.trim(),
        learning_goals: cleanList(form.learning_goals),
        activities: {
          Senin: joinLines(form.activities.Senin),
          Selasa: joinLines(form.activities.Selasa),
          Rabu: joinLines(form.activities.Rabu),
          Kamis: joinLines(form.activities.Kamis),
        },
      });
      toast('success', `RPPM minggu ke-${week.week_number} tersimpan`);
      onSaved();
    } catch (err) {
      toast('danger', `Gagal menyimpan RPPM: ${err.message || err}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal show={show} onHide={onHide} centered size="lg">
      <Form onSubmit={handleSubmit}>
        <Modal.Header closeButton>
          <Modal.Title className="fs-6">
            Ubah RPPM - Minggu ke-{week?.week_number} ({week?.start_date} s.d. {week?.end_date})
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Row className="g-3">
            <Col md={12}>
              <Form.Group>
                <Form.Label>Fokus sub-tema</Form.Label>
                <Form.Control
                  value={form.subtheme}
                  onChange={(e) => set('subtheme', e.target.value)}
                  placeholder="mis. Gejala Alam (awan, pelangi, angin)"
                />
              </Form.Group>
            </Col>
            <Col md={12}>
              <MultiInput
                label="Tujuan pembelajaran"
                value={form.learning_goals}
                onChange={(v) => set('learning_goals', v)}
                addLabel="Tambah tujuan pembelajaran"
                placeholder="mis. Anak mengenal Sang Pencipta melalui gejala alam"
                hint="Setiap tujuan menempati satu kolom sendiri. Klik “Tambah tujuan pembelajaran” untuk menambah kolom baru."
                multiline
              />
            </Col>
            {DAY_NAMES.map((day) => (
              <Col md={6} key={day}>
                <MultiInput
                  label={`Rencana kegiatan - ${day}`}
                  value={form.activities[day] || []}
                  onChange={(v) => setDay(day, v)}
                  addLabel={`Tambah kegiatan ${day}`}
                  placeholder={`Kegiatan ${day} sesuai fokus sub-tema`}
                  multiline
                />
              </Col>
            ))}
          </Row>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={onHide} disabled={busy}>
            Batal
          </Button>
          <Button type="submit" variant="primary" disabled={busy}>
            {busy ? 'Menyimpan...' : 'Simpan RPPM'}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}
