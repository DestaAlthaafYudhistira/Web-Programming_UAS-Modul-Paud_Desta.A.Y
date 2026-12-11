/**
 * Autentikasi LOGIN OTP EMAIL (tanpa kata sandi):
 *  1) Pengguna memasukkan email yang didaftarkan Kepala Sekolah.
 *  2) Supabase mengirim kode OTP 6 digit ke email tersebut.
 *  3) Pengguna memasukkan kode -> sesi login dibuat.
 *
 * Endpoint dipakai: /auth/v1/otp dengan create_user=false, sehingga HANYA
 * email yang sudah terdaftar di auth.users (dibuat admin/kepsek) yang bisa
 * menerima kode; email asing ditolak sejak awal.
 */
import { KEPSEK_EMAILS } from './config';
import { apiFetch, saveSession, loadSession, clearSession } from './rest';
import { list, create } from './db';

const cleanMail = (email) => String(email || '').trim().toLowerCase();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UNREGISTERED_MSG =
  'Email belum terdaftar. Minta Kepala Sekolah mendaftarkan Anda di menu "Data Guru".';

/* ---------------------------------------------------------------- */
/* Langkah 1: minta kode OTP                                         */
/* ---------------------------------------------------------------- */
export async function requestOtp(email) {
  const mail = cleanMail(email);
  if (!EMAIL_RE.test(mail)) throw new Error('Format email tidak valid.');

  try {
    await apiFetch('/auth/v1/otp', { method: 'POST', body: { email: mail, create_user: false } });
    return {};
  } catch (err) {
    const message = String(err.message || '').toLowerCase();
    // create_user=false: email yang belum ada di auth.users ditolak Supabase
    // dengan pesan "Signups not allowed for otp" (atau "user not found").
    if (
      message.includes('not found') ||
      message.includes('user_not_found') ||
      message.includes('signups not allowed')
    ) {
      throw new Error(UNREGISTERED_MSG);
    }
    if (err.status === 429) {
      throw new Error('Terlalu banyak permintaan. Tunggu beberapa menit lalu minta kode baru.');
    }
    if (message.includes('smtp') || message.includes('provider') || message.includes('rate limit')) {
      throw new Error('Pengiriman email gagal. Periksa konfigurasi SMTP/email provider Supabase.');
    }
    throw err;
  }
}

/* ---------------------------------------------------------------- */
/* Langkah 2: verifikasi kode OTP                                    */
/* ---------------------------------------------------------------- */
export async function verifyOtp(email, code) {
  const mail = cleanMail(email);
  const token = String(code || '').replace(/\D/g, '');
  if (token.length !== 6) throw new Error('Kode OTP harus 6 angka.');

  const data = await apiFetch('/auth/v1/verify', {
    method: 'POST',
    body: { type: 'email', email: mail, token },
  });
  saveSession({
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    user: data.user,
  });
  const profile = await ensureProfile(data.user);
  if (profile?.is_active === false) {
    await logout();
    throw new Error('Akun ini dinonaktifkan. Hubungi Kepala Sekolah.');
  }
  return profile;
}

/* ---------------------------------------------------------------- */
/* Profil & sesi                                                      */
/* ---------------------------------------------------------------- */

/**
 * Profil pengguna; dibuat otomatis saat login pertama (untuk bootstrap
 * akun kepala sekolah). Profil guru normalnya dibuat oleh Kepala Sekolah
 * melalui menu "Data Guru" (edge function create-teacher).
 */
async function ensureProfile(user) {
  const rows = await list('profiles', { id: user.id });
  if (rows.length) return rows[0];

  const email = (user.email || '').toLowerCase();
  const role = KEPSEK_EMAILS.includes(email) ? 'kepsek' : 'guru';
  const meta = user.user_metadata || {};
  return create('profiles', {
    id: user.id,
    email,
    full_name: meta.full_name || email.split('@')[0] || 'Pengguna',
    phone: meta.phone || '',
    class_id: meta.class_id || null,
    role,
  });
}

/** Profil pengguna yang sedang masuk, atau null bila belum ada sesi. */
export async function currentProfile() {
  const session = loadSession();
  if (!session?.user?.id) return null;
  try {
    const rows = await list('profiles', { id: session.user.id });
    if (rows.length) return rows[0];
    return await ensureProfile(session.user);
  } catch {
    return null;
  }
}

export async function logout() {
  try {
    await apiFetch('/auth/v1/logout', { method: 'POST' });
  } catch {
    /* abaikan kegagalan logout di server */
  }
  clearSession();
}
