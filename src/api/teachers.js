/**
 * API manajemen biodata guru (dipakai Kepala Sekolah di menu "Data Guru").
 *
 * Semua perubahan memanggil Edge Function "create-teacher" yang memakai
 * service role untuk membuat/mengubah akun auth (tanpa kata sandi, tanpa
 * OTP bisa login) + baris profiles. Guru baru langsung bisa login OTP
 * dengan email yang didaftarkan.
 */
import { apiFetch } from './rest';
import { list } from './db';

const cleanMail = (email) => String(email || '').trim().toLowerCase();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function callTeacherFunction(body) {
  try {
    return await apiFetch('/functions/v1/create-teacher', {
      method: 'POST',
      body,
    });
  } catch (err) {
    if (err instanceof TypeError) {
      throw new Error(
        'Tidak dapat menghubungi Edge Function create-teacher. Pastikan fungsi sudah di-deploy ke proyek Supabase.',
      );
    }
    throw err;
  }
}

/** Semua guru (profil role = 'guru'). */
export async function listTeachers() {
  const rows = await list('profiles');
  return rows.filter((r) => r.role === 'guru');
}

/**
 * Tambah/ubah guru. teacher: { id?, email, full_name, phone, class_id, is_active }.
 * Pemanggilan ini membuat akun auth (bila belum ada) sehingga guru bisa login OTP.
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

  const res = await callTeacherFunction({
    action: 'upsert',
    teacher: { ...payload, id: teacher.id || null },
  });
  return res?.profile || null;
}

/** Aktifkan/nonaktifkan login guru. */
export async function setTeacherActive(id, active) {
  const res = await callTeacherFunction({
    action: active ? 'activate' : 'deactivate',
    teacher: { id },
  });
  return res?.profile || null;
}

/** Hapus guru (profil + akun auth). */
export async function deleteTeacher(id) {
  await callTeacherFunction({ action: 'delete', teacher: { id } });
  return null;
}
