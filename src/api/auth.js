/**
 * Autentikasi (login/logout) Supabase Auth REST API.
 * Mode demo memakai akun contoh yang tersimpan di demo.js.
 */
import { DEMO_MODE, KEPSEK_EMAILS } from './config';
import { apiFetch, saveSession, loadSession, clearSession } from './rest';
import { list, create, update } from './db';
import { demoStore } from './demo';

const delay = (ms = 400) => new Promise((r) => setTimeout(r, ms));

async function migrateLegacyProfile(profile) {
  if (profile.full_name === 'Munik Rahayu') {
    return update('profiles', profile.id, { full_name: 'Nunik Rahayu' });
  }
  return profile;
}

export async function login(email, password) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const pass = String(password || '');

  if (DEMO_MODE) {
    await delay();
    const user = demoStore.demoUsers().find((u) => u.email === cleanEmail && u.password === pass);
    if (!user) {
      throw new Error('Email atau kata sandi salah. (Mode demo: gunakan akun demo yang tertera)');
    }
    demoStore.setCurrent(user.email);
    return currentProfile();
  }

  const data = await apiFetch('/auth/v1/token?grant_type=password', {
    method: 'POST',
    body: { email: cleanEmail, password: pass },
  });
  saveSession({
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    user: data.user,
  });
  return ensureProfile(data.user);
}

/** Profil guru/kepala sekolah; dibuat otomatis saat login pertama. */
async function ensureProfile(user) {
  const rows = await list('profiles', { id: user.id });
  if (rows.length) return migrateLegacyProfile(rows[0]);

  const email = (user.email || '').toLowerCase();
  const role =
    user.user_metadata?.role === 'kepsek' || KEPSEK_EMAILS.includes(email) ? 'kepsek' : 'guru';
  const full_name = user.user_metadata?.full_name || email.split('@')[0] || 'Pengguna';
  return create('profiles', { id: user.id, full_name, role });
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
    if (rows.length) return await migrateLegacyProfile(rows[0]);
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
