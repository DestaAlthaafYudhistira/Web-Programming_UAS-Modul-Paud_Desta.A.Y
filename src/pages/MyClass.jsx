import { useEffect, useState } from 'react';
import Badge from 'react-bootstrap/Badge';
import Button from 'react-bootstrap/Button';
import Card from 'react-bootstrap/Card';
import Col from 'react-bootstrap/Col';
import Row from 'react-bootstrap/Row';
import Table from 'react-bootstrap/Table';
import { useNavigate } from 'react-router-dom';
import { list } from '../api/db';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { EmptyState, Loading, PageHeader } from '../components/ui';
import { fmtShort, todayISO } from '../utils/dates';

export default function MyClass() {
  const { profile } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [classes, setClasses] = useState([]);
  const [students, setStudents] = useState([]);
  const [topics, setTopics] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [classRows, studentRows, topicRows] = await Promise.all([
          list('classes'),
          list('students'),
          list('topics'),
        ]);
        if (!active) return;
        setClasses(classRows);
        setStudents(studentRows);
        setTopics(topicRows);
      } catch (error) {
        if (active) toast('danger', `Gagal memuat kelas dan siswa: ${error.message || error}`);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [toast]);

  if (loading) return <Loading label="Memuat kelas dan siswa..." />;

  if (classes.length === 0) {
    return (
      <>
        <PageHeader
          title="Kelas & Siswa"
          subtitle="Lihat informasi kelas yang ditugaskan kepada Anda dan daftar siswanya."
        />
        <EmptyState
          title="Belum ada kelas yang ditugaskan"
          hint="Hubungi Kepala Sekolah untuk mengatur kelas mengajar Anda."
        />
      </>
    );
  }

  const today = todayISO();

  return (
    <>
      <PageHeader
        title="Kelas & Siswa"
        subtitle="Informasi kelas yang Anda ampu, topik pembelajaran, dan daftar siswa."
      />
      <Row className="g-3">
        {classes.map((kelas) => {
          const classStudents = students.filter((student) => student.class_id === kelas.id);
          const classTopics = topics.filter((topic) => topic.class_id === kelas.id);
          const activeTopics = classTopics.filter(
            (topic) => topic.start_date <= today && today <= topic.end_date,
          );

          return (
            <Col xs={12} key={kelas.id}>
              <Card>
                <Card.Header className="d-flex flex-wrap justify-content-between align-items-center gap-2">
                  <span className="fw-semibold">{kelas.name}</span>
                  <div className="d-flex flex-wrap gap-2">
                    <Badge bg="light" text="dark">{classStudents.length} siswa</Badge>
                    <Badge bg="light" text="dark">{classTopics.length} topik</Badge>
                    <Badge bg={activeTopics.length ? 'success' : 'secondary'}>
                      {activeTopics.length} topik berjalan
                    </Badge>
                  </div>
                </Card.Header>
                <Card.Body>
                  <Row className="g-3">
                    <Col xs={12}>
                      <div className="small text-muted">Guru pengampu</div>
                      <div className="fw-semibold">{profile?.full_name || '-'}</div>
                    </Col>
                    <Col xs={12}>
                      <h2 className="h6 mb-2">Topik Pembelajaran</h2>
                      {classTopics.length ? (
                        <div className="d-grid gap-2">
                          {classTopics.map((topic) => {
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
                    </Col>
                    <Col xs={12}>
                      <h2 className="h6 mb-2">Daftar Siswa ({classStudents.length})</h2>
                      <Table responsive hover bordered size="sm" className="mb-0 align-middle">
                        <thead className="table-light">
                          <tr>
                            <th>Nama</th>
                            <th>Panggilan</th>
                            <th>Tanggal lahir</th>
                            <th>Orang tua</th>
                          </tr>
                        </thead>
                        <tbody>
                          {classStudents.map((student) => (
                            <tr key={student.id}>
                              <td>{student.full_name}</td>
                              <td>{student.nickname || '-'}</td>
                              <td>{student.birth_date ? fmtShort(student.birth_date) : '-'}</td>
                              <td>{student.parent_name || '-'}</td>
                            </tr>
                          ))}
                          {classStudents.length === 0 && (
                            <tr>
                              <td colSpan={4} className="text-center text-muted">
                                Belum ada siswa di kelas ini.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </Table>
                    </Col>
                  </Row>
                </Card.Body>
              </Card>
            </Col>
          );
        })}
      </Row>
    </>
  );
}
