/**
 * Lapisan pembatasan data per kelas (guru hanya melihat/mengubah
 * data kelas tempat ia mengajar; kepala sekolah melihat semua).
 *
 * Profil pengguna aktif disetel oleh AuthContext lewat setScopeProfile(),
 * lalu SEMUA pembacaan/tulisan data melewati lapisan ini (via db.js).
 * Dengan begitu halaman (Topik, Anekdot, Laporan, dsb.) tidak perlu
 * mengulang logika penyaringan; dropdown "pilih kelas" otomatis
 * hanya berisi kelas guru sendiri.
 *
 * Sejak pembaruan pembagian peran pembelajaran: Kepala Sekolah hanya
 * MEMBACA RPPM, RPPH, dan catatan anekdot (isi materi milik guru kelas);
 * yang boleh ia tulis adalah Perencanaan (topik per bulan + semester),
 * kelas, siswa, dan data guru.
 *
 * Pada mode Supabase, Row Level Security (supabase_migration_otp.sql)
 * menegakkan aturan yang sama di sisi server; lapisan ini menjadi
 * lapisan kedua agar mode demo pun berperilaku identik.
 */

let currentProfile = null; // profil yang sedang masuk
let topicClasses = {}; // topic_id -> class_id (peta topik, utk menyaring RPPM)
let hydrators = null; // { listRaw } disuntikkan db.js (hindari import melingkar)

export function setScopeProfile(profile) {
  currentProfile = profile || null;
}

export function initScope(h) {
  hydrators = h || null;
}

const isKepsek = () => currentProfile?.role === 'kepsek';
const myClassId = () => currentProfile?.class_id || null;

/** Kelas dari sebuah topik; isi peta topik dari database bila belum ada. */
async function classOfTopic(topicId) {
  if (!topicId) return null;
  if (topicId in topicClasses) return topicClasses[topicId] || null;
  try {
    const rows = (await hydrators?.listRaw?.('topics')) || [];
    topicClasses = {};
    rows.forEach((t) => {
      topicClasses[t.id] = t.class_id || null;
    });
  } catch {
    /* peta tetap kosong -> akses ditolak */
  }
  return topicClasses[topicId] || null;
}

// Tabel yang memiliki kolom class_id.
const CLASS_TABLES = new Set(['topics', 'rpph', 'students', 'anecdotes']);

/** Saring hasil pembacaan sesuai peran pengguna aktif. */
export function scopeRows(table, rows) {
  if (table === 'topics') {
    // perbarui peta topik -> class_id sebelum menyaring
    rows.forEach((t) => {
      topicClasses[t.id] = t.class_id || null;
    });
  }
  if (!currentProfile || isKepsek()) return rows;

  if (table === 'profiles') return rows.filter((r) => r.id === currentProfile.id);
  if (table === 'classes') return rows.filter((r) => r.id === myClassId());
  if (table === 'rppm') return rows.filter((r) => topicClasses[r.topic_id] === myClassId());
  if (CLASS_TABLES.has(table)) return rows.filter((r) => r.class_id === myClassId());
  return rows; // semesters dkk. boleh dibaca semua pengguna login
}

// Isi pembelajaran milik guru kelas: kepala sekolah HANYA MEMBACA.
// (Topik tetap boleh ditulis kepsek karena disusun lewat menu Perencanaan;
//  kelas, siswa, semester, dan profil guru dikelola lewat Data Sekolah.)
const KEPSEK_READONLY_TABLES = new Set(['rppm', 'rpph', 'anecdotes']);

/**
 * Periksa hak tulis (buat/ubah/hapus) sebelum data disimpan.
 * payload berupa data baru (create), {id, ...patch} (update), atau {id} (hapus).
 * fetchRow(table, id) dipakai mengambil baris lama saat perlu.
 */
export async function assertWrite(table, payload, fetchRow) {
  if (!currentProfile) return; // belum login (bootstrap profil sendiri)
  if (isKepsek()) {
    if (KEPSEK_READONLY_TABLES.has(table)) {
      throw new Error(
        'Kepala Sekolah hanya dapat melihat data ini. Perubahan dilakukan oleh guru kelas.',
      );
    }
    return; // topik (Perencanaan), kelas, siswa, semester, profil: boleh
  }
  const mine = myClassId();

  if (CLASS_TABLES.has(table)) {
    const oldRow = payload?.id ? await fetchRow(table, payload.id) : null;
    const cls = oldRow?.class_id ?? payload?.class_id ?? null;
    if (cls !== mine || (payload?.class_id && payload.class_id !== mine)) {
      throw new Error('Anda hanya boleh mengubah data kelas tempat Anda mengajar.');
    }
    return;
  }

  if (table === 'rppm') {
    const oldRow = payload?.id ? await fetchRow(table, payload.id) : null;
    const topicId = oldRow?.topic_id ?? payload?.topic_id ?? null;
    if ((await classOfTopic(topicId)) !== mine) {
      throw new Error('Anda hanya boleh mengubah RPPM kelas tempat Anda mengajar.');
    }
    return;
  }

  // classes, semesters, profiles: hanya kepala sekolah.
  throw new Error('Hanya Kepala Sekolah yang boleh mengubah data ini.');
}
