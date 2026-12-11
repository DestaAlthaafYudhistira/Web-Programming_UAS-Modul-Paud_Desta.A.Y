/**
 * Autentikasi LOGIN OTP EMAIL (tanpa kata sandi):
 *  1) Pengguna memasukkan email yang didaftarkan Kepala Sekolah.
 *  2) Sistem mengirim kode OTP 6 digit ke email tersebut.
 *  3) Pengguna memasukkan kode -> sesi login dibuat.
 *
 * Mode Supabase : Supabase Auth REST API (/auth/v1/otp dengan
 *   create_user=false, sehingga HANYA email yang sudah didaftarkan
 *   admin/kepsek yang bisa menerima kode; email asing ditolak).
 * Mode demo     : kode ditampilkan di layar (tidak ada email asli).
 */
import { DEMO_MODE, KEPSEK_EMAILS } from './config';
import { apiFetch, saveSession, loadSession, clearSession } from './rest';
import { list, create } from './db';
import { demoStore } from './demo';

const delay = (ms = 400) => new Promise((r) => setTimeout(r, ms));

const OTP_KEY = 'sipaud_demo_otp';
const OTP_TTL_MS = 10 * 60 * 1000; // kode berlaku 10 menit
const OTP_MAX_TRIES = 5;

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

  if (DEMO_MODE) {
    await delay();
    const rows = await demoStore.list('profiles');
    const user = rows.find((u) => cleanMail(u.email) === mail);
    if (!user) throw new Error(UNREGISTERED_MSG);
    if (user.is_active === false) throw new Error('Akun ini dinonaktifkan. Hubungi Kepala Sekolah.');
    const code = String(Math.floor(100000 + Math.random() * 900000));
    localStorage.setItem(
      OTP_KEY,
      JSON.stringify({ email: mail, code, expires: Date.now() + OTP_TTL_MS, tries: 0 }),
    );
    return { demoCode: code };
  }

  try {
    // create_user=false -> Supabase menolak email yang belum terdaftar
    // di auth.users (yang hanya dibuat lewat pendaftaran kepsek).
    await apiFetch('/auth/v1/otp', { method: 'POST', body: { email: mail, create_user: false } });
    return {};
  } catch (err) {
    const message = String(err.message || '').toLowerCase();
    if (message.includes('not found') || message.includes('user_not_found')) {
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

  if (DEMO_MODE) {
    await delay();
    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem(OTP_KEY) || 'null');
    } catch {
      saved = null;
    }
    if (!saved || saved.email !== mail) throw new Error('Minta kode OTP terlebih dahulu.');
    if (Date.now() > saved.expires) {
      localStorage.removeItem(OTP_KEY);
      throw new Error('Kode OTP kedaluwarsa. Minta kode baru.');
    }
    if (saved.tries >= OTP_MAX_TRIES) {
      localStorage.removeItem(OTP_KEY);
      throw new Error('Percobaan melebihi batas. Minta kode baru.');
    }
    if (saved.code !== token) {
      saved.tries += 1;
      localStorage.setItem(OTP_KEY, JSON.stringify(saved));
      throw new Error(`Kode OTP salah. Sisa percobaan: ${OTP_MAX_TRIES - saved.tries}.`);
    }
    localStorage.removeItem(OTP_KEY);
    demoStore.setCurrent(mail);
    return currentProfile();
  }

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
  if (DEMO_MODE) {
    const email = demoStore.currentEmail();
    if (!email) return null;
    const rows = await demoStore.list('profiles', { email });
    return rows[0] || null;
  }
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
  if (DEMO_MODE) {
    demoStore.setCurrent(null);
    return;
  }
  try {
    await apiFetch('/auth/v1/logout', { method: 'POST' });
  } catch {
    /* abaikan kegagalan logout di server */
  }
  clearSession();
}
