import { useEffect, useState } from 'react';
import Button from 'react-bootstrap/Button';
import Card from 'react-bootstrap/Card';
import Col from 'react-bootstrap/Col';
import Form from 'react-bootstrap/Form';
import Row from 'react-bootstrap/Row';
import Spinner from 'react-bootstrap/Spinner';
import { list } from '../api/db';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { SCHOOL_NAME } from '../api/config';
import { PageHeader } from '../components/ui';
import {
  exportAnekdotReport,
  exportPlannerReport,
  exportTeacherSemesterReport,
  exportTopicReport,
} from '../utils/pdf';
import { activeSemesterOf, monthsBetween, semesterLabel } from '../utils/dates';

/**
 * Laporan PDF:
 *  1. Topik + RPPM + RPPH dalam satu PDF (guru & kepala sekolah)
 *  2. Catatan Anekdot satu semester - dengan foto
 *  3. Susunan Topik/Modul per bulan (kepala sekolah) atau laporan lengkap semester (guru)
 */
export default function Reports() {
  const toast = useToast();
  const { profile, isKepsek } = useAuth();

  const [classes, setClasses] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [topics, setTopics] = useState([]);
  const [students, setStudents] = useState([]);
  const [profiles, setProfiles] = useState([]);

  const [fSem, setFSem] = useState('');
  const [fClass, setFClass] = useState('');
  const [fTopic, setFTopic] = useState('');
  const [fStudent, setFStudent] = useState('');

  const [busy1, setBusy1] = useState(false);
  const [busy2, setBusy2] = useState(false);
  const [busy3, setBusy3] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [cl, sm, tp, st, pr] = await Promise.all([
          list('classes'),
          list('semesters'),
          list('topics', { order: 'start_date.desc' }),
          list('students'),
          list('profiles'),
        ]);
        setClasses(cl);
        setSemesters(sm);
        setTopics(tp);
        setStudents(st);
        setProfiles(pr);
        setFSem(activeSemesterOf(sm)?.id || '');
      } catch (err) {
        toast('danger', `Gagal memuat data: ${err.message || err}`);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const semester = semesters.find((s) => s.id === fSem);
  const kelas = classes.find((c) => c.id === fClass);
  const topicOptions = topics.filter(
    (t) => (!fSem || t.semester_id === fSem) && (!fClass || t.class_id === fClass),
  );
  const guruName =
    (profiles.find((p) => p.id === topicOptions.find((t) => t.id === fTopic)?.created_by) || {})
      .full_name ||
    (profiles.find((p) => p.role === 'guru') || {}).full_name ||
    profile?.full_name ||
    '';
  const kepsekName = (profiles.find((p) => p.role === 'kepsek') || {}).full_name || '';

  /** 1. Laporan gabungan Topik + RPPM + RPPH. */
  async function generateTopicReport() {
    const topic = topics.find((t) => t.id === fTopic);
    if (!topic) {
      toast('warning', 'Pilih topik terlebih dahulu');
      return;
    }
    setBusy1(true);
    try {
      const [rppmList, rpphList] = await Promise.all([
        list('rppm', { filters: { topic_id: topic.id }, order: 'week_number.asc' }),
        list('rpph', { filters: { topic_id: topic.id }, order: 'date.asc' }),
      ]);
      await exportTopicReport({
        school: SCHOOL_NAME,
        className: classes.find((item) => item.id === topic.class_id)?.name || kelas?.name || '-',
        semesterLabel: semester ? semesterLabel(semester) : '-',
        teacherName: guruName,
        kepsekName,
        topic,
        rppmList,
        rpphList,
      });
      toast('success', 'Laporan PDF Topik + RPPM + RPPH berhasil dibuat');
    } catch (err) {
      toast('danger', `Gagal membuat PDF: ${err.message || err}`);
    } finally {
      setBusy1(false);
    }
  }

  /** 2. Laporan Catatan Anekdot satu semester. */
  async function generateAnekdotReport() {
    if (!semester || !kelas) {
      toast('warning', 'Pilih semester dan kelas terlebih dahulu');
      return;
    }
    setBusy2(true);
    try {
      const filters = {
        class_id: kelas.id,
        date_gte: semester.start_date,
        date_lte: semester.end_date,
      };
      if (fStudent) filters.student_id = fStudent;
      const entries = await list('anecdotes', filters, 'date.asc');
      const studentsById = Object.fromEntries(students.map((s) => [s.id, s]));
      await exportAnekdotReport({
        school: SCHOOL_NAME,
        className: kelas.name,
        semesterLabel: semesterLabel(semester),
        teacherName: guruName,
        kepsekName,
        entries,
        studentsById,
      });
      toast(
        'success',
        `Laporan anekdot ${semesterLabel(semester)} kelas ${kelas.name} (${entries.length} catatan) berhasil dibuat`,
      );
    } catch (err) {
      toast('danger', `Gagal membuat PDF: ${err.message || err}`);
    } finally {
      setBusy2(false);
    }
  }

  /** 3. Susunan topik per bulan satu semester. */
  async function generatePlannerReport() {
    if (!semester) {
      toast('warning', 'Pilih semester terlebih dahulu');
      return;
    }
    setBusy3(true);
    try {
      const semesterTopics = await list('topics', {
        filters: { semester_id: semester.id },
        order: 'start_date.asc',
      });
      const months = monthsBetween(semester.start_date, semester.end_date);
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
      setBusy3(false);
    }
  }

  async function generateTeacherSemesterReport() {
    if (!semester) {
      toast('warning', 'Pilih semester terlebih dahulu');
      return;
    }
    const semesterTopics = topics
      .filter((topic) => topic.semester_id === semester.id)
      .sort((a, b) => a.start_date.localeCompare(b.start_date));
    if (!semesterTopics.length) {
      toast('info', 'Belum ada topik pada semester yang dipilih');
      return;
    }

    setBusy3(true);
    try {
      const [allRppm, allRpph] = await Promise.all([
        list('rppm', { order: 'week_number.asc' }),
        list('rpph', { order: 'date.asc' }),
      ]);
      const topicReports = semesterTopics.map((topic) => ({
        topic,
        className: classes.find((kelasRow) => kelasRow.id === topic.class_id)?.name || '-',
        rppmList: allRppm.filter((week) => week.topic_id === topic.id),
        rpphList: allRpph.filter((daily) => daily.topic_id === topic.id),
      }));
      await exportTeacherSemesterReport({
        school: SCHOOL_NAME,
        semesterLabel: semesterLabel(semester),
        teacherName: profile?.full_name || '',
        topicReports,
      });
      toast('success', `Laporan lengkap ${semesterLabel(semester)} berhasil dibuat`);
    } catch (err) {
      toast('danger', `Gagal membuat PDF: ${err.message || err}`);
    } finally {
      setBusy3(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Laporan PDF"
        subtitle="Cetak laporan sesuai kebutuhan: perencanaan lengkap, anekdot semester, atau susunan topik bulanan."
      />

      <Row className="g-3">
        <Col lg={6}>
          <Card className="h-100">
            <Card.Header className="fw-semibold">
              <i className="bi bi-file-earmark-pdf me-1 text-brand" aria-hidden="true" />
              Laporan Topik + RPPM + RPPH (satu PDF)
            </Card.Header>
            <Card.Body>
              <p className="small text-muted">
                Satu PDF berisi topik/modul, seluruh RPPM mingguan, dan rincian RPPH Senin-Kamis.
              </p>
              <Row className="g-2 mb-2">
                <Col md={4}>
                  <Form.Label className="small text-muted mb-1">Semester</Form.Label>
                  <Form.Select value={fSem} onChange={(e) => { setFSem(e.target.value); setFTopic(''); }}>
                    <option value="">Semua</option>
                    {semesters.map((s) => (
                      <option key={s.id} value={s.id}>{semesterLabel(s)}</option>
                    ))}
                  </Form.Select>
                </Col>
                <Col md={4}>
                  <Form.Label className="small text-muted mb-1">Kelas</Form.Label>
                  <Form.Select value={fClass} onChange={(e) => { setFClass(e.target.value); setFTopic(''); }}>
                    <option value="">Semua kelas</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </Form.Select>
                </Col>
                <Col md={4}>
                  <Form.Label className="small text-muted mb-1">Topik</Form.Label>
                  <Form.Select value={fTopic} onChange={(e) => setFTopic(e.target.value)}>
                    <option value="">- pilih topik -</option>
                    {topicOptions.map((t) => (
                      <option key={t.id} value={t.id}>{t.title}</option>
                    ))}
                  </Form.Select>
                </Col>
              </Row>
              <Button variant="primary" onClick={generateTopicReport} disabled={busy1 || !fTopic}>
                {busy1 ? <Spinner size="sm" animation="border" /> : <><i className="bi bi-printer me-1" aria-hidden="true" /> Buat PDF</>}
              </Button>
            </Card.Body>
          </Card>
        </Col>

        <Col lg={6}>
          <Card className="h-100">
            <Card.Header className="fw-semibold">
              <i className="bi bi-card-image me-1 text-brand" aria-hidden="true" />
              Laporan Catatan Anekdot - Satu Semester
            </Card.Header>
            <Card.Body>
              <p className="small text-muted">
                Rekap catatan anekdot (beserta foto) selama satu semester penuh, bukan harian/mingguan.
              </p>
              <Row className="g-2 mb-2">
                <Col md={4}>
                  <Form.Label className="small text-muted mb-1">Semester</Form.Label>
                  <Form.Select value={fSem} onChange={(e) => setFSem(e.target.value)}>
                    <option value="">- pilih semester -</option>
                    {semesters.map((s) => (
                      <option key={s.id} value={s.id}>{semesterLabel(s)}</option>
                    ))}
                  </Form.Select>
                </Col>
                <Col md={4}>
                  <Form.Label className="small text-muted mb-1">Kelas</Form.Label>
                  <Form.Select value={fClass} onChange={(e) => setFClass(e.target.value)}>
                    <option value="">- pilih kelas -</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </Form.Select>
                </Col>
                <Col md={4}>
                  <Form.Label className="small text-muted mb-1">Siswa (opsional)</Form.Label>
                  <Form.Select value={fStudent} onChange={(e) => setFStudent(e.target.value)}>
                    <option value="">Semua siswa</option>
                    {students
                      .filter((s) => !fClass || s.class_id === fClass)
                      .map((s) => (
                        <option key={s.id} value={s.id}>{s.full_name}</option>
                      ))}
                  </Form.Select>
                </Col>
              </Row>
              <Button variant="primary" onClick={generateAnekdotReport} disabled={busy2 || !fSem || !fClass}>
                {busy2 ? <Spinner size="sm" animation="border" /> : <><i className="bi bi-printer me-1" aria-hidden="true" /> Buat PDF</>}
              </Button>
            </Card.Body>
          </Card>
        </Col>

        <Col lg={12}>
          <Card>
            <Card.Header className="fw-semibold">
              <i className="bi bi-calendar3 me-1 text-brand" aria-hidden="true" />
              {isKepsek
                ? 'Susunan Topik/Modul per Bulan - Satu Semester'
                : 'Susunan Topik/Modul, RPPM & RPPH - Satu Semester'}
            </Card.Header>
            <Card.Body>
              <p className="small text-muted">
                {isKepsek
                  ? 'Matriks bulan x kelas berisi topik yang berjalan tiap bulan dalam semester dipilih.'
                  : 'Laporan lengkap semua topik dalam semester terpilih, beserta rincian RPPM mingguan dan RPPH harian.'}
              </p>
              <Row className="g-2 mb-2 align-items-end">
                <Col md={4}>
                  <Form.Label className="small text-muted mb-1">Semester</Form.Label>
                  <Form.Select value={fSem} onChange={(e) => setFSem(e.target.value)}>
                    <option value="">- pilih semester -</option>
                    {semesters.map((s) => (
                      <option key={s.id} value={s.id}>{semesterLabel(s)}</option>
                    ))}
                  </Form.Select>
                </Col>
              </Row>
              <Button
                variant="primary"
                onClick={isKepsek ? generatePlannerReport : generateTeacherSemesterReport}
                disabled={busy3 || !fSem}
              >
                {busy3 ? <Spinner size="sm" animation="border" /> : <><i className="bi bi-printer me-1" aria-hidden="true" /> Buat PDF</>}
              </Button>
            </Card.Body>
          </Card>
        </Col>
      </Row>
    </>
  );
}
