import { useEffect, useState } from 'react';
import Button from 'react-bootstrap/Button';
import Col from 'react-bootstrap/Col';
import Form from 'react-bootstrap/Form';
import Modal from 'react-bootstrap/Modal';
import Row from 'react-bootstrap/Row';
import { create, update } from '../api/db';
import { useToast } from '../context/ToastContext';
import { fmtID } from '../utils/dates';
import { cleanList, splitLines } from '../utils/text';
import MultiInput from './MultiInput';

/**
 * Modal buat/ubah RPPH (rencana pembelajaran harian, Senin-Kamis).
 * RPPH menjabarkan RPPM mingguan secara detail:
 * sub-tema, tujuan, alat/bahan, pembukaan, kegiatan inti, refleksi, penutup.
 * Terisi otomatis dari RPPM minggu yang dipilih.
 * Langkah kegiatan inti memakai MultiInput (satu langkah satu kolom).
 *
 * readOnly=true dipakai Kepala Sekolah untuk MELIHAT detail RPPH saja
 * (semua input terkunci, tanpa tombol simpan).
 */
export default function RpphModal({ show, onHide, onSaved, week, day, dateISO, rpph, topic, readOnly = false }) {
  const toast = useToast();
  const [form, setForm] = useState({
    subtheme: '',
    objective: '',
    materials: '',
    opening: '',
    core: [],
    reflection: '',
    closing: '',
  });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (show && week) {
      const base = rpph || {
        subtheme: week.subtheme || '',
        objective: (week.learning_goals || [])[0] || '',
        materials: '',
        opening: '',
        // pra-isi langkah inti dari kegiatan RPPM hari tersebut
        core: splitLines((week.activities || {})[day]),
        reflection: '',
        closing: '',
      };
      setForm({
        subtheme: base.subtheme || '',
        objective: base.objective || '',
        materials: base.materials || '',
        opening: base.opening || '',
        core: Array.isArray(base.core_steps)
          ? [...base.core_steps]
          : splitLines(base.core),
        reflection: base.reflection || '',
        closing: base.closing || '',
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, week, rpph, day]);

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  async function handleSubmit(event) {
    event.preventDefault();
    if (readOnly || !week || !topic) return;
    const payload = {
      rppm_id: week.id,
      topic_id: topic.id,
      class_id: topic.class_id,
      date: dateISO,
      day,
      subtheme: form.subtheme.trim(),
      objective: form.objective.trim(),
      materials: form.materials.trim(),
      opening: form.opening.trim(),
      core_steps: cleanList(form.core),
      reflection: form.reflection.trim(),
      closing: form.closing.trim(),
    };
    setBusy(true);
    try {
      if (rpph?.id) {
        await update('rpph', rpph.id, payload);
        toast('success', `RPPH ${day} berhasil diperbarui`);
      } else {
        await create('rpph', payload);
        toast('success', `RPPH ${fmtID(dateISO)} berhasil dibuat`);
      }
      onSaved();
    } catch (err) {
      toast('danger', `Gagal menyimpan RPPH: ${err.message || err}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal show={show} onHide={onHide} centered size="lg">
      <Form onSubmit={handleSubmit}>
        <Modal.Header closeButton>
          <Modal.Title className="fs-6">
            {readOnly ? 'Detail' : rpph?.id ? 'Ubah' : 'Buat'} RPPH - {dateISO ? fmtID(dateISO) : ''}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Row className="g-3">
            <Col md={12}>
              <Form.Group>
                <Form.Label>Sub-tema / fokus hari ini</Form.Label>
                <Form.Control
                  readOnly={readOnly}
                  value={form.subtheme}
                  onChange={(e) => set('subtheme', e.target.value)}
                  placeholder="mis. Gejala Alam - Awan"
                />
              </Form.Group>
            </Col>
            <Col md={12}>
              <Form.Group>
                <Form.Label>Tujuan pembelajaran</Form.Label>
                <Form.Control
                  readOnly={readOnly}
                  as="textarea"
                  rows={2}
                  value={form.objective}
                  onChange={(e) => set('objective', e.target.value)}
                  placeholder="mis. Anak mengenal awan dan mengetahui tempat awan berada"
                />
              </Form.Group>
            </Col>
            <Col md={12}>
              <Form.Group>
                <Form.Label>Alat & bahan</Form.Label>
                <Form.Control
                  readOnly={readOnly}
                  value={form.materials}
                  onChange={(e) => set('materials', e.target.value)}
                  placeholder="mis. Kertas tissue, lem, kertas warna, pensil"
                />
              </Form.Group>
            </Col>
            <Col md={12}>
              <Form.Group>
                <Form.Label>Kegiatan pembukaan</Form.Label>
                <Form.Control
                  readOnly={readOnly}
                  as="textarea"
                  rows={2}
                  value={form.opening}
                  onChange={(e) => set('opening', e.target.value)}
                  placeholder="mis. Doa, salam, dan gerak tepuk jari"
                />
              </Form.Group>
            </Col>
            <Col md={12}>
              <MultiInput
                label="Kegiatan inti (urutan langkah)"
                value={form.core}
                onChange={(v) => set('core', v)}
                addLabel="Tambah langkah kegiatan"
                placeholder="mis. Mengenalkan awan dan tempat awan berada"
                hint={readOnly ? undefined : 'Terisi otomatis dari RPPM minggu ini (bisa diubah). Satu langkah satu kolom.'}
                readOnly={readOnly}
                numbered
                multiline
              />
            </Col>
            <Col md={6}>
              <Form.Group>
                <Form.Label>Refleksi</Form.Label>
                <Form.Control
                  readOnly={readOnly}
                  as="textarea"
                  rows={2}
                  value={form.reflection}
                  onChange={(e) => set('reflection', e.target.value)}
                  placeholder="mis. Anak diberi bintang kecil sebagai apresiasi"
                />
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group>
                <Form.Label>Penutup</Form.Label>
                <Form.Control
                  readOnly={readOnly}
                  as="textarea"
                  rows={2}
                  value={form.closing}
                  onChange={(e) => set('closing', e.target.value)}
                  placeholder="mis. Doa pulang dan salam"
                />
              </Form.Group>
            </Col>
          </Row>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={onHide} disabled={busy}>
            {readOnly ? 'Tutup' : 'Batal'}
          </Button>
          {!readOnly && (
            <Button type="submit" variant="primary" disabled={busy}>
              {busy ? 'Menyimpan...' : 'Simpan RPPH'}
            </Button>
          )}
        </Modal.Footer>
      </Form>
    </Modal>
  );
}
