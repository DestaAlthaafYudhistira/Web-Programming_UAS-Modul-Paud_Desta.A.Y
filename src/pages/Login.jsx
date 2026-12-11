import { useEffect, useState } from 'react';
import Alert from 'react-bootstrap/Alert';
import Button from 'react-bootstrap/Button';
import Card from 'react-bootstrap/Card';
import Col from 'react-bootstrap/Col';
import Container from 'react-bootstrap/Container';
import Form from 'react-bootstrap/Form';
import InputGroup from 'react-bootstrap/InputGroup';
import Row from 'react-bootstrap/Row';
import Spinner from 'react-bootstrap/Spinner';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { DEMO_MODE, SCHOOL_NAME } from '../api/config';
import { demoAccounts } from '../api/demo';

const RESEND_SECONDS = 60;

/**
 * Halaman login OTP email (dua langkah, tanpa kata sandi):
 *  1) Masukkan email terdaftar -> sistem mengirim kode OTP 6 digit.
 *  2) Masukkan kode -> masuk aplikasi.
 * Mode demo menampilkan kode di layar (tidak ada email asli).
 */
export default function Login() {
  const { requestOtp, verifyOtp } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState('email'); // 'email' | 'otp'
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [info, setInfo] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  async function askCode(targetEmail) {
    setError('');
    setInfo('');
    setBusy(true);
    try {
      const res = await requestOtp(targetEmail);
      setEmail(targetEmail);
      setCode('');
      setStep('otp');
      setCooldown(RESEND_SECONDS);
      setInfo(
        res.demoCode
          ? `Mode demo: kode OTP untuk ${targetEmail} adalah ${res.demoCode}. Saat tersambung ke Supabase, kode dikirim ke email asli.`
          : `Kode OTP dikirim ke ${targetEmail}. Periksa kotak masuk dan folder spam Anda.`,
      );
    } catch (err) {
      setError(err.message || 'Gagal mengirim kode OTP.');
    } finally {
      setBusy(false);
    }
  }

  async function handleEmailSubmit(event) {
    event.preventDefault();
    await askCode(String(email || '').trim());
  }

  async function handleVerifySubmit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const profile = await verifyOtp(email, code);
      navigate('/', { state: { welcome: profile.full_name } });
    } catch (err) {
      setError(err.message || 'Kode OTP salah atau kedaluwarsa.');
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
                    <strong>Mode demo aktif.</strong> Login memakai kode OTP;
                    kode ditampilkan di layar. Data tersimpan di browser ini.
                    <div className="mt-2 d-grid gap-2">
                      {demoAccounts().map((acc) => (
                        <Button
                          key={acc.email}
                          size="sm"
                          variant="outline-primary"
                          disabled={busy}
                          onClick={() => askCode(acc.email)}
                        >
                          {acc.label}
                        </Button>
                      ))}
                    </div>
                  </Alert>
                )}

                {error && (
                  <Alert variant="danger" className="small" dismissible onClose={() => setError('')}>
                    {error}
                  </Alert>
                )}
                {info && step === 'otp' && (
                  <Alert variant="info" className="small" dismissible onClose={() => setInfo('')}>
                    {info}
                  </Alert>
                )}

                {step === 'email' ? (
                  <Form onSubmit={handleEmailSubmit}>
                    <Form.Group className="mb-4">
                      <Form.Label>Email terdaftar</Form.Label>
                      <Form.Control
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="nama@contoh.id"
                        autoComplete="email"
                        required
                      />
                      <Form.Text className="text-muted small d-block mt-1">
                        Akun didaftarkan oleh Kepala Sekolah. Email yang belum terdaftar
                        tidak akan menerima kode.
                      </Form.Text>
                    </Form.Group>
                    <Button type="submit" variant="primary" className="w-100" size="lg" disabled={busy}>
                      {busy ? <Spinner size="sm" animation="border" /> : 'Kirim Kode OTP'}
                    </Button>
                  </Form>
                ) : (
                  <Form onSubmit={handleVerifySubmit}>
                    <div className="text-center mb-3">
                      <i className="bi bi-envelope-check text-brand" style={{ fontSize: '2rem' }} aria-hidden="true" />
                      <p className="mb-1 small">Masukkan 6 digit kode yang dikirim ke</p>
                      <p className="fw-semibold mb-0">{email}</p>
                    </div>
                    <Form.Group className="mb-3">
                      <Form.Label>Kode OTP</Form.Label>
                      <InputGroup>
                        <InputGroup.Text>
                          <i className="bi bi-shield-lock" aria-hidden="true" />
                        </InputGroup.Text>
                        <Form.Control
                          value={code}
                          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder="000000"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          className="text-center fs-4"
                          style={{ letterSpacing: '0.45em' }}
                          autoFocus
                          required
                        />
                      </InputGroup>
                    </Form.Group>
                    <Button type="submit" variant="primary" className="w-100" size="lg" disabled={busy || code.length !== 6}>
                      {busy ? <Spinner size="sm" animation="border" /> : 'Verifikasi & Masuk'}
                    </Button>
                    <div className="d-flex justify-content-between mt-3 small">
                      <Button
                        variant="link"
                        className="p-0 text-decoration-none"
                        disabled={cooldown > 0 || busy}
                        onClick={() => askCode(email)}
                      >
                        {cooldown > 0 ? `Kirim ulang (${cooldown}s)` : 'Kirim ulang kode'}
                      </Button>
                      <Button
                        variant="link"
                        className="p-0 text-decoration-none"
                        onClick={() => {
                          setStep('email');
                          setInfo('');
                          setError('');
                          setCooldown(0);
                        }}
                      >
                        Ganti email
                      </Button>
                    </div>
                  </Form>
                )}
              </Card.Body>
            </Card>
          </Col>
        </Row>
      </Container>
    </main>
  );
}
