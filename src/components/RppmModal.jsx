import { useEffect, useState } from 'react';
import Button from 'react-bootstrap/Button';
import Col from 'react-bootstrap/Col';
import Form from 'react-bootstrap/Form';
import Modal from 'react-bootstrap/Modal';
import Row from 'react-bootstrap/Row';
import { update } from '../api/db';
import { useToast } from '../context/ToastContext';
import { DAY_NAMES } from '../utils/dates';

/**
 * Modal ubah RPPM (rencana pembelajaran mingguan) pada satu minggu.
 * Minggu dibuat otomatis dari rentang topik; guru mengisi fokus sub-tema,
 * tujuan pembelajaran, dan rencana kegiatan per hari (Senin-Kamis).
 */
export default function RppmModal({ show, onHide, onSaved, week }) {
  const toast = useToast();
  const [form, setForm] = useState({ subtheme: '', learning_goals: '', activities: {} });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (show && week) {
      setForm({
        subtheme: week.subtheme || '',
        learning_goals: (week.learning_goals || []).join('\n'),
        activities: { ...(week.activities || {}) },
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, week]);

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  async function handleSubmit(event) {
    event.preventDefault();
    if (!week?.id) return;
    setBusy(true);
    try {
      await update('rppm', week.id, {
        subtheme: form.subtheme.trim(),
        learning_goals: form.learning_goals
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        activities: {
          Senin: (form.activities.Senin || '').trim(),
          Selasa: (form.activities.Selasa || '').trim(),
          Rabu: (form.activities.Rabu || '').trim(),
          Kamis: (form.activities.Kamis || '').trim(),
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
              <Form.Group>
                <Form.Label>Tujuan pembelajaran (satu per baris)</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={4}
                  value={form.learning_goals}
                  onChange={(e) => set('learning_goals', e.target.value)}
                  placeholder={'mis.\nAnak mengenal Sang Pencipta melalui gejala alam\nAnak berlatih adab sehari-hari (salam, doa)'}
                />
              </Form.Group>
            </Col>
            {DAY_NAMES.map((day) => (
              <Col md={6} key={day}>
                <Form.Group>
                  <Form.Label>Rencana kegiatan - {day}</Form.Label>
                  <Form.Control
                    as="textarea"
                    rows={2}
                    value={form.activities[day] || ''}
                    onChange={(e) => set('activities', { ...form.activities, [day]: e.target.value })}
                    placeholder={`Kegiatan ${day} sesuai fokus sub-tema`}
                  />
                </Form.Group>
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
