import { useState } from 'react';
import Alert from 'react-bootstrap/Alert';
import Button from 'react-bootstrap/Button';
import Card from 'react-bootstrap/Card';
import Col from 'react-bootstrap/Col';
import Container from 'react-bootstrap/Container';
import Form from 'react-bootstrap/Form';
import Row from 'react-bootstrap/Row';
import Spinner from 'react-bootstrap/Spinner';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { DEMO_MODE, SCHOOL_NAME } from '../api/config';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const profile = await login(email, password);
      navigate('/', { state: { welcome: profile.full_name } });
    } catch (err) {
      setError(err.message || 'Gagal masuk. Cek email dan kata sandi.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-vh-100 d-flex align-items-center bg-brand-soft py-4">
      <Container>
        <Row className="justify-content-center">
          <Col md={7} lg={5} xl={4}>
            <Card className="shadow">
              <Card.Body className="p-4">
                <div className="text-center mb-4">
                  <div
                    className="d-inline-flex align-items-center justify-content-center rounded-circle bg-brand text-white mb-2"
                    style={{ width: 64, height: 64, fontSize: '1.6rem' }}
                    aria-hidden="true"
                  >
                    <i className="bi bi-brightness-alt-high-fill" />
                  </div>
                  <h1 className="h4 fw-bold mb-1">{SCHOOL_NAME}</h1>
                  <div className="text-muted small">
                    SI-PAUD - Topik/Modul, RPPM, RPPH & Catatan Anekdot
                  </div>
                </div>

                {DEMO_MODE && (
                  <Alert variant="warning" className="small">
                    <strong>Mode demo aktif.</strong> Data tersimpan di browser ini.
                    <div className="mt-2 d-grid gap-2">
                      <Button size="sm" variant="outline-primary" onClick={() => { setEmail('guru@paudlily.id'); setPassword('paudlily123'); }}>
                        Isi akun Guru (Nunik Rahayu)
                      </Button>
                      <Button size="sm" variant="outline-primary" onClick={() => { setEmail('kepsek@paudlily.id'); setPassword('paudlily123'); }}>
                        Isi akun Kepala Sekolah
                      </Button>
                    </div>
                  </Alert>
                )}

                {error && (
                  <Alert variant="danger" className="small" dismissible onClose={() => setError('')}>
                    {error}
                  </Alert>
                )}

                <Form onSubmit={handleSubmit}>
                  <Form.Group className="mb-3">
                    <Form.Label>Email</Form.Label>
                    <Form.Control
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nama@contoh.id"
                      autoComplete="email"
                      required
                    />
                  </Form.Group>
                  <Form.Group className="mb-4">
                    <Form.Label>Kata sandi</Form.Label>
                    <Form.Control
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Kata sandi"
                      autoComplete="current-password"
                      required
                    />
                  </Form.Group>
                  <Button type="submit" variant="primary" className="w-100" size="lg" disabled={busy}>
                    {busy ? <Spinner size="sm" animation="border" /> : 'Masuk'}
                  </Button>
                </Form>
              </Card.Body>
            </Card>
          </Col>
        </Row>
      </Container>
    </main>
  );
}
