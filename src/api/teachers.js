/**
 * API manajemen biodata guru (dipakai Kepala Sekolah di menu "Data Guru").
 *
 * Mode demo     : langsung menulis ke penyimpanan demo (tabel profiles).
 * Mode Supabase : memanggil Edge Function "create-teacher" yang memakai
 *   service role untuk membuat akun auth (tanpa kata sandi, tanpa OTP
 *   bisa login) + baris profiles. Guru baru langsung bisa login OTP
 *   dengan email yang didaftarkan.
 */
import { DEMO_MODE } from './config';
import { apiFetch } from './rest';
import { demoStore } from './demo';
import { list } from './db';

const cleanMail = (email) => String(email || '').trim().toLowerCase();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Semua guru (profil role = 'guru'). */
export async function listTeachers() {
  const rows = await list('profiles');
  return rows.filter((r) => r.role === 'guru');
}

/**
 * Tambah/ubah guru. teacher: { id?, email, full_name, phone, class_id, is_active }.
 * Di mode Supabase, pemanggilan ini membuat akun auth (bila belum ada)
 * sehingga guru bisa login OTP.
 */
export async function saveTeacher(teacher) {
  const payload = {
    email: cleanMail(teacher.email),
    full_name: String(teacher.full_name || '').trim(),
    phone: String(teacher.phone || '').trim(),
    class_id: teacher.class_id || null,
    is_active: teacher.is_active !== false,
  };

  if (!EMAIL_RE.test(payload.email)) throw new Error('Format email tidak valid.');
  if (!payload.full_name) throw new Error('Nama lengkap wajib diisi.');
  if (!payload.class_id) throw new Error('Pilih kelas tempat guru mengajar.');

  if (DEMO_MODE) {
    const all = await demoStore.list('profiles');
    const duplicate = all.find(
      (p) => p.email === payload.email && p.id !== (teacher.id || null),
    );
    if (duplicate) throw new Error('Email sudah dipakai guru lain.');
    if (teacher.id) {
      return demoStore.update('profiles', teacher.id, { ...payload, role: 'guru' });
    }
    return demoStore.create('profiles', { ...payload, role: 'guru' });
  }

  const res = await apiFetch('/functions/v1/create-teacher', {
    method: 'POST',
    body: {
      action: 'upsert',
      teacher: { ...payload, id: teacher.id || null },
    },
  });
  return res?.profile || null;
}

/** Aktifkan/nonaktifkan login guru. */
export async function setTeacherActive(id, active) {
  if (DEMO_MODE) return demoStore.update('profiles', id, { is_active: !!active });
  const res = await apiFetch('/functions/v1/create-teacher', {
    method: 'POST',
    body: { action: active ? 'activate' : 'deactivate', teacher: { id } },
  });
  return res?.profile || null;
}

/** Hapus guru (profil + akun auth di mode Supabase). */
export async function deleteTeacher(id) {
  if (DEMO_MODE) return demoStore.remove('profiles', id);
  await apiFetch('/functions/v1/create-teacher', {
    method: 'POST',
    body: { action: 'delete', teacher: { id } },
  });
  return null;
}
