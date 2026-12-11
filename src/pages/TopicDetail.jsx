import { useEffect, useState } from 'react';
import Alert from 'react-bootstrap/Alert';
import Badge from 'react-bootstrap/Badge';
import Button from 'react-bootstrap/Button';
import Card from 'react-bootstrap/Card';
import Col from 'react-bootstrap/Col';
import Row from 'react-bootstrap/Row';
import Table from 'react-bootstrap/Table';
import { useNavigate, useParams } from 'react-router-dom';
import { create, list, remove } from '../api/db';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { SCHOOL_NAME } from '../api/config';
import { ConfirmModal, EmptyState, Loading, PageHeader } from '../components/ui';
import TopicFormModal from '../components/TopicFormModal';
import RppmModal from '../components/RppmModal';
import RpphModal from '../components/RpphModal';
import { exportTopicReport } from '../utils/pdf';
import {
  DAY_NAMES,
  addDays,
  diffDays,
  fmtID,
  fmtShort,
  semesterLabel,
  todayISO,
  weeksInRange,
} from '../utils/dates';

/**
 * Detail satu Topik/Modul:
 * - info topik + sub-topik
 * - RPPM per minggu (minggu 1 s.d. minggu terakhir, Senin-Kamis)
 * - RPPH harian (Senin-Kamis) yang menjabarkan RPPM secara detail
 * - cetak laporan PDF gabungan Topik + RPPM + RPPH
 */
export default function TopicDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { profile, isKepsek } = useAuth(); // kepsek: hanya melihat detail (baca-saja)

  const [topic, setTopic] = useState(null);
  const [kelas, setKelas] = useState(null);
  const [semester, setSemester] = useState(null);
  const [allClasses, setAllClasses] = useState([]);
  const [allSemesters, setAllSemesters] = useState([]);
  const [rppmList, setRppmList] = useState([]);
  const [rpphList, setRpphList] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [genBusy, setGenBusy] = useState(false);
  const [printBusy, setPrintBusy] = useState(false);

  const [showTopicForm, setShowTopicForm] = useState(false);
  const [showRppm, setShowRppm] = useState(false);
  const [editingRppm, setEditingRppm] = useState(null);
  const [rpphSlot, setRpphSlot] = useState(null); // { week, day, dateISO, rpph }
  const [confirm, setConfirm] = useState(null);
  const [busyDelete, setBusyDelete] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const [t] = await list('topics', { filters: { id } });
      if (!t) {
        toast('warning', 'Topik tidak ditemukan');
        navigate('/topik');
        return;
      }
      const [cl, sm] = await Promise.all([
        list('classes'),
        list('semesters'),
      ]);
      const [rp, rh, pr] = await Promise.all([
        list('rppm', { filters: { topic_id: t.id }, order: 'week_number.asc' }),
        list('rpph', { filters: { topic_id: t.id }, order: 'date.asc' }),
        list('profiles'),
      ]);
      setTopic(t);
      setKelas((cl || []).find((c) => c.id === t.class_id) || null);
      setSemester((sm || []).find((s) => s.id === t.semester_id) || null);
      setAllClasses(cl || []);
      setAllSemesters(sm || []);
      setRppmList(rp);
      setRpphList(rh);
      setProfiles(pr);
    } catch (err) {
      toast('danger', `Gagal memuat topik: ${err.message || err}`);
      navigate('/topik');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (loading) return <Loading label="Memuat detail topik..." />;
  if (!topic) return null;

  const today = todayISO();
  const duration = diffDays(topic.start_date, topic.end_date) + 1;
  const guruName =
    (profiles.find((p) => p.id === topic.created_by) || {}).full_name ||
    (profiles.find((p) => p.role === 'guru') || {}).full_name ||
    '';
  const kepsekName = (profiles.find((p) => p.role === 'kepsek') || {}).full_name || '';

  /** Membuat RPPM minggu 1..akhir secara otomatis dari rentang topik. */
  async function generateWeeks() {
    setGenBusy(true);
    try {
      const weeks = weeksInRange(topic.start_date, topic.end_date);
      const existing = new Set(rppmList.map((w) => w.start_date));
      const toAdd = weeks.filter((w) => !existing.has(w.start_date));
      for (const w of toAdd) {
        // draf RPPM: fokus sub-tema mengikuti sub-topik jika tersedia
        const subtopic = (topic.subtopics || [])[w.week_number - 1] || '';
        await create('rppm', {
          topic_id: topic.id,
          week_number: w.week_number,
          start_date: w.start_date,
          end_date: w.end_date,
          subtheme: subtopic,
          learning_goals: [],
          activities: {},
        });
      }
      await load();
      toast(
        'success',
        toAdd.length
          ? `${toAdd.length} RPPM mingguan dibuat otomatis (Senin-Kamis). Lengkapi fokus & kegiatannya.`
          : 'Semua minggu sudah memiliki RPPM',
      );
    } catch (err) {
      toast('danger', `Gagal membuat RPPM: ${err.message || err}`);
    } finally {
      setGenBusy(false);
    }
  }

  async function handlePrint() {
    setPrintBusy(true);
    try {
      await exportTopicReport({
        school: SCHOOL_NAME,
        className: kelas?.name || '-',
        semesterLabel: semesterLabel(semester),
        teacherName: guruName,
        kepsekName,
        topic,
        rppmList,
        rpphList,
      });
      toast('success', 'Laporan PDF (Topik + RPPM + RPPH) berhasil dibuat');
    } catch (err) {
      toast('danger', `Gagal membuat PDF: ${err.message || err}`);
    } finally {
      setPrintBusy(false);
    }
  }

  async function handleDelete() {
    if (!confirm?.target || !confirm?.table) return;
    setBusyDelete(true);
    try {
      await remove(confirm.table, confirm.target.id);
      toast('success', `${confirm.label} dihapus`);
      setConfirm(null);
      if (confirm.table === 'topics') {
        navigate('/topik');
        return;
      }
      await load();
    } catch (err) {
      toast('danger', `Gagal menghapus: ${err.message || err}`);
    } finally {
      setBusyDelete(false);
    }
  }

  const askDeleteTopic = () =>
    setConfirm({
      table: 'topics',
      target: topic,
      label: `Topik "${topic.title}" beserta seluruh RPPM/RPPH`,
      message: `Hapus topik "${topic.title}"? Seluruh RPPM dan RPPH pada topik ini juga akan terhapus.`,
    });

  /**
   * Kegiatan per hari pada RPPM kini bisa berisi lebih dari satu baris
   * (tiap baris satu kegiatan). Tampilkan sebagai daftar bernomor
   * bila lebih dari satu; satu baris tampil sebagai teks biasa.
   */
  function renderDayActivities(text) {
    const lines = (text || '')
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!lines.length) return '-';
    if (lines.length === 1) return lines[0];
    return (
      <ol className="mb-0 ps-4">
        {lines.map((l, i) => (
          <li key={i}>{l}</li>
        ))}
      </ol>
    );
  }

  return (
    <>
      <PageHeader
        title={topic.title}
        subtitle={`${kelas?.name || '-'} - ${semesterLabel(semester)} - ${duration} hari (${fmtShort(topic.start_date)} s.d. ${fmtShort(topic.end_date)})`}
      >
        <Button variant="primary" onClick={handlePrint} disabled={printBusy}>
          {printBusy ? 'Menyusun PDF...' : <><i className="bi bi-printer me-1" aria-hidden="true" /> Cetak Laporan PDF</>}
        </Button>
        {!isKepsek && (
          <>
            <Button variant="outline-secondary" onClick={() => setShowTopicForm(true)}>
              <i className="bi bi-pencil" aria-hidden="true" /> Ubah Topik
            </Button>
            <Button variant="outline-danger" onClick={askDeleteTopic}>
              <i className="bi bi-trash" aria-hidden="true" /> Hapus
            </Button>
          </>
        )}
      </PageHeader>

      <div className="topic-detail-actions" aria-label="Navigasi detail topik">
        <Button
          size="sm"
          variant="light"
          className="shadow-sm"
          onClick={() => navigate('/topik')}
        >
          <i className="bi bi-arrow-left me-1" aria-hidden="true" />
          Kembali ke Topik
        </Button>
        <Button
          size="sm"
          variant="primary"
          className="shadow-sm"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        >
          <i className="bi bi-arrow-up me-1" aria-hidden="true" />
          Ke atas
        </Button>
      </div>

      <Row className="g-3">
        <Col lg={4} xl={3}>
          <Card className="h-100">
            <Card.Header className="fw-semibold">
              <i className="bi bi-info-circle me-1" aria-hidden="true" /> Informasi topik
            </Card.Header>
            <Card.Body>
              <div className="text-muted small mb-1">Sub-topik</div>
              {(topic.subtopics || []).length ? (
                <div className="mb-3">
                  {(topic.subtopics || []).map((s) => (
                    <Badge key={s} bg="light" text="dark" className="d-block text-start mb-1 fw-normal">
                      {s}
                    </Badge>
                  ))}
                </div>
              ) : (
                <div className="text-muted small mb-3">Belum ada sub-topik</div>
              )}
              <div className="text-muted small mb-1">Deskripsi / tujuan umum</div>
              <p className="small mb-3">{topic.description || '-'}</p>
              <div className="text-muted small mb-1">Dibuat oleh</div>
              <div className="small mb-0">{guruName || '-'}</div>
            </Card.Body>
          </Card>
        </Col>

        <Col lg={8} xl={9}>
          <Card className="mb-3">
            <Card.Header className="d-flex flex-wrap justify-content-between align-items-center gap-2">
              <span className="fw-semibold">
                <i className="bi bi-calendar-week me-1" aria-hidden="true" /> RPPM - Rencana Pembelajaran Mingguan
              </span>
              {!isKepsek && (
                <Button size="sm" variant="primary" onClick={generateWeeks} disabled={genBusy}>
                  {genBusy ? 'Membuat...' : <><i className="bi bi-magic me-1" aria-hidden="true" /> Buat RPPM Otomatis (minggu 1 s.d. terakhir)</>}
                </Button>
              )}
            </Card.Header>
            <Card.Body>
              {rppmList.length === 0 ? (
                <EmptyState
                  title="Belum ada RPPM"
                  hint={
                    isKepsek
                      ? 'Belum ada RPPM pada topik ini. RPPM mingguan disusun oleh guru kelas.'
                      : 'Klik Buat RPPM Otomatis untuk membuat RPPM minggu 1 hingga minggu terakhir topik (format Senin-Kamis).'
                  }
                >
                  {!isKepsek && (
                    <Button variant="primary" onClick={generateWeeks} disabled={genBusy}>
                      Buat RPPM Otomatis
                    </Button>
                  )}
                </EmptyState>
              ) : (
                rppmList.map((w) => {
                  const isCurrent = w.start_date <= today && today <= w.end_date;
                  return (
                    <section key={w.id} className="border rounded-3 p-3 mb-3">
                      <header className="d-flex flex-wrap justify-content-between align-items-start gap-2">
                        <div>
                          <h2 className="h6 fw-bold mb-1">
                            Minggu ke-{w.week_number}
                            {isCurrent && (
                              <Badge bg="success" className="ms-2 align-middle">Pekan ini</Badge>
                            )}
                          </h2>
                          <div className="text-muted small">
                            {fmtShort(w.start_date)} s.d. {fmtShort(w.end_date)} (Senin-Kamis)
                            {w.subtheme ? ` - Fokus: ${w.subtheme}` : ''}
                          </div>
                        </div>
                        {!isKepsek && (
                          <div className="d-flex gap-2">
                            <Button
                              size="sm"
                              variant="outline-secondary"
                              onClick={() => { setEditingRppm(w); setShowRppm(true); }}
                            >
                              Ubah RPPM
                            </Button>
                            <Button
                              size="sm"
                              variant="outline-danger"
                              onClick={() =>
                                setConfirm({
                                  table: 'rppm',
                                  target: w,
                                  label: `RPPM minggu ke-${w.week_number}`,
                                  message: `Hapus RPPM minggu ke-${w.week_number}? RPPH pada minggu ini juga akan terhapus.`,
                                })
                              }
                            >
                              Hapus
                            </Button>
                          </div>
                        )}
                      </header>

                      {(w.learning_goals || []).length > 0 && (
                        <>
                          <div className="text-muted small mt-2 mb-1">Tujuan pembelajaran</div>
                          <ol className="small mb-2 ps-4">
                            {(w.learning_goals || []).map((g, i) => (
                              <li key={i}>{g}</li>
                            ))}
                          </ol>
                        </>
                      )}

                      <div className="table-responsive mb-2">
                        <Table size="sm" className="mb-0" bordered>
                          <thead className="table-light">
                            <tr>
                              <th style={{ width: 90 }}>Hari</th>
                              <th>Rencana kegiatan (RPPM)</th>
                            </tr>
                          </thead>
                          <tbody>
                            {DAY_NAMES.map((day) => (
                              <tr key={day}>
                                <td className="fw-semibold small">{day}</td>
                                <td className="small">{renderDayActivities((w.activities || {})[day])}</td>
                              </tr>
                            ))}
                          </tbody>
                        </Table>
                      </div>

                      <div className="text-muted small mb-2 mt-2">
                        RPPH harian (menjabarkan RPPM secara detail):
                      </div>
                      <Row className="g-2">
                        {DAY_NAMES.map((day, idx) => {
                          const dateISO = addDays(w.start_date, idx);
                          const rpph = rpphList.find((r) => r.date === dateISO && r.rppm_id === w.id);
                          return (
                            <Col xs={12} md={6} key={`${w.id}-${day}`}>
                              <div className="day-slot">
                                <div className="day-label">
                                  {day} - {fmtShort(dateISO)}
                                </div>
                                {rpph ? (
                                  <div className="small">
                                    <div className="fw-semibold text-brand">{rpph.subtheme || 'RPPH'}</div>
                                    <div className="text-muted">{rpph.objective || '-'}</div>
                                  </div>
                                ) : (
                                  <div className="small text-muted">Belum ada RPPH</div>
                                )}
                                {rpph && (
                                  <Button
                                    size="sm"
                                    variant="outline-primary"
                                    className="align-self-start"
                                    onClick={() => setRpphSlot({ week: w, day, dateISO, rpph })}
                                  >
                                    {isKepsek ? 'Lihat RPPH' : 'Lihat / Ubah RPPH'}
                                  </Button>
                                )}
                                {!isKepsek && !rpph && (
                                  <Button
                                    size="sm"
                                    variant="primary"
                                    className="align-self-start"
                                    onClick={() => setRpphSlot({ week: w, day, dateISO, rpph: null })}
                                  >
                                    Buat RPPH
                                  </Button>
                                )}
                              </div>
                            </Col>
                          );
                        })}
                      </Row>
                    </section>
                  );
                })
              )}
            </Card.Body>
          </Card>

          <Alert variant="light" className="small border">
            <i className="bi bi-info-circle text-brand me-1" aria-hidden="true" />
            Tombol <strong>Buat RPPM Otomatis</strong> menghitung minggu Senin-Kamis dari rentang
            topik (minggu ke-1 s.d. minggu terakhir) sesuai kebutuhan RPPM per topik. Setiap hari
            (Senin-Kamis) dibuat RPPH terpisah yang mengikuti RPPM. Terakhir, gunakan{' '}
            <strong>Cetak Laporan PDF</strong> untuk laporan gabungan Topik + RPPM + RPPH dalam satu PDF.
          </Alert>
        </Col>
      </Row>

      <TopicFormModal
        show={showTopicForm}
        onHide={() => setShowTopicForm(false)}
        onSaved={() => { setShowTopicForm(false); load(); }}
        initial={topic}
        classes={allClasses}
        semesters={allSemesters}
      />

      <RppmModal
        show={showRppm}
        onHide={() => setShowRppm(false)}
        onSaved={() => { setShowRppm(false); load(); }}
        week={editingRppm}
      />

      {rpphSlot && (
        <RpphModal
          show={!!rpphSlot}
          onHide={() => setRpphSlot(null)}
          onSaved={() => { setRpphSlot(null); load(); }}
          week={rpphSlot.week}
          day={rpphSlot.day}
          dateISO={rpphSlot.dateISO}
          rpph={rpphSlot.rpph}
          topic={topic}
          readOnly={isKepsek}
        />
      )}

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
