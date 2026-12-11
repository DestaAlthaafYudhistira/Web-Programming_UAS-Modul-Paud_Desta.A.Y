/**
 * Penyimpanan data MODE DEMO berbasis localStorage.
 * Struktur tabel & data contoh sama dengan supabase_setup.sql,
 * sehingga tampilan dan alur aplikasi identik dengan mode Supabase.
 * Data contoh diambil dari dokumen asli Pos PAUD Lily:
 * topik "Alam Semesta" (sub-topik gejala alam: awan, pelangi, angin).
 */
// v2: profil guru kini ber-email/telepon/kelas/is_active (login OTP).
const DB_KEY = 'sipaud_demo_db_v2';
const CURRENT_KEY = 'sipaud_demo_current';

const delay = (ms = 350) => new Promise((r) => setTimeout(r, ms));
const uuid = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `id-${Date.now()}-${Math.random().toString(36).slice(2)}`;

/* ---------------------------------------------------------------- */
/* Data contoh                                                       */
/* ---------------------------------------------------------------- */
function seed() {
  const now = new Date().toISOString();
  return {
    classes: [
      { id: 'cls-a', name: 'Kelompok Bermain A', code: 'A', age_group: '2-4 tahun', description: 'Kelompok pagi', created_at: now },
      { id: 'cls-b', name: 'Kelompok Bermain B', code: 'B', age_group: '4-5 tahun', description: 'Kelompok siang', created_at: now },
    ],
    semesters: [
      { id: 'sem-2026-1', year_label: '2026/2027', term: 1, start_date: '2026-07-13', end_date: '2026-12-18', created_at: now },
      { id: 'sem-2026-2', year_label: '2026/2027', term: 2, start_date: '2027-01-11', end_date: '2027-06-25', created_at: now },
    ],
    profiles: [
      { id: 'prof-guru', email: 'guru@paudlily.id', full_name: 'Munik Rahayu', role: 'guru', phone: '0812-1111-2222', class_id: 'cls-a', is_active: true, created_at: now },
      { id: 'prof-guru2', email: 'guru2@paudlily.id', full_name: 'Siti Aminah', role: 'guru', phone: '0813-3333-4444', class_id: 'cls-b', is_active: true, created_at: now },
      { id: 'prof-kepsek', email: 'kepsek@paudlily.id', full_name: 'Kepala Pos PAUD Lily', role: 'kepsek', phone: '0811-0000-0000', class_id: null, is_active: true, created_at: now },
    ],
    topics: [
      {
        id: 'topic-alam',
        title: 'Alam Semesta',
        class_id: 'cls-a',
        semester_id: 'sem-2026-1',
        subtopics: [
          'Benda Langit (matahari, bulan, bintang)',
          'Siang dan Malam',
          'Cuaca',
          'Gejala Alam (awan, pelangi, angin)',
        ],
        description:
          'Pengenalan lingkungan sekitar anak: benda langit, siang dan malam, cuaca, serta gejala alam (awan, pelangi, angin). Mengacu pada modul ajar Pos PAUD Lily, lagu pengiring "Pelangi-Pelangi".',
        start_date: '2026-11-09',
        end_date: '2026-12-17',
        created_by: 'prof-guru',
        created_at: now,
      },
    ],
    rppm: [
      {
        id: 'rppm-1', topic_id: 'topic-alam', week_number: 1, start_date: '2026-11-09', end_date: '2026-11-12',
        subtheme: 'Benda Langit',
        learning_goals: [
          'Anak mengenal matahari, bulan, dan bintang',
          'Anak dapat menyebutkan benda langit yang terlihat siang dan malam',
        ],
        activities: {
          Senin: 'Mengenal matahari dan kegunaannya melalui poster/gambar',
          Selasa: 'Mengenal bulan dan bintang; bercerita tentang malam hari',
          Rabu: 'Membuat bintang dari kertas origami',
          Kamis: 'Bernyanyi "Bintang Kecil" dan menggambar benda langit',
        },
        created_at: now,
      },
      {
        id: 'rppm-2', topic_id: 'topic-alam', week_number: 2, start_date: '2026-11-16', end_date: '2026-11-19',
        subtheme: 'Siang dan Malam',
        learning_goals: ['Anak mengenal perbedaan siang (terang) dan malam (gelap)'],
        activities: {
          Senin: 'Mengenal kegiatan anak saat siang dan malam',
          Selasa: 'Bermain bayangan (terang-gelap) dengan senter',
          Rabu: 'Menggunting dan menempel gambar siang/malam',
          Kamis: 'Menyanyikan lagu siang-malam; cerita menjelang tidur',
        },
        created_at: now,
      },
      {
        id: 'rppm-3', topic_id: 'topic-alam', week_number: 3, start_date: '2026-11-23', end_date: '2026-11-26',
        subtheme: 'Cuaca',
        learning_goals: ['Anak mengenal cuaca panas, hujan, cerah, dan mendung'],
        activities: {
          Senin: 'Mengamati cuaca pagi di halaman sekolah',
          Selasa: 'Mengenal hujan dan mendung; bermain miniatur payung',
          Rabu: 'Membuat prakarya awan mendung dari kapas',
          Kamis: 'Mewarnai gambar panas (matahari) dan bermain air',
        },
        created_at: now,
      },
      {
        id: 'rppm-4', topic_id: 'topic-alam', week_number: 4, start_date: '2026-11-30', end_date: '2026-12-03',
        subtheme: 'Gejala Alam (awan, pelangi, angin)',
        learning_goals: [
          'Anak mengenal Sang Pencipta melalui gejala alam',
          'Anak berlatih adab sehari-hari (salam, doa)',
          'Anak melatih motorik kasar dan halus',
          'Anak mengembangkan rasa ingin tahu',
        ],
        activities: {
          Senin: 'Upacara bendera; membuat awan dari kertas origami/tissue; hafalan doa harian dan surat pendek',
          Selasa: 'Mengenal warna pelangi; menyanyikan lagu "Pelangi-Pelangi"; mewarnai gambar pelangi',
          Rabu: 'Membuat pelangi dari plastisin; kegiatan mewarnai; bermain jepit (motorik halus)',
          Kamis: 'Mengenal angin; merasakan tiupan angin; meniup balon; membuat kipas dari kertas',
        },
        created_at: now,
      },
      {
        id: 'rppm-5', topic_id: 'topic-alam', week_number: 5, start_date: '2026-12-07', end_date: '2026-12-10',
        subtheme: 'Gejala Alam - Praktik',
        learning_goals: ['Anak mengulang dan memperdalam materi gejala alam melalui praktik'],
        activities: {
          Senin: 'Pengulangan: awan, pelangi, angin dengan media kartu',
          Selasa: 'Prakarya prakarya angin: mainan kincir kertas',
          Rabu: 'Praktik melihat awan di luar kelas dan mencocokkan bentuknya',
          Kamis: 'Permainan angin: meniup kapas/balon berkelompok',
        },
        created_at: now,
      },
      {
        id: 'rppm-6', topic_id: 'topic-alam', week_number: 6, start_date: '2026-12-14', end_date: '2026-12-17',
        subtheme: 'Evaluasi & Penutup Tema',
        learning_goals: ['Evaluasi perkembangan anak selama tema Alam Semesta'],
        activities: {
          Senin: 'Evaluasi menyebutkan benda langit dan gejala alam',
          Selasa: 'Unjuk karya prakarya tema Alam Semesta',
          Rabu: 'Menyanyikan lagu-lagu tema (Pelangi-Pelangi, Bintang Kecil)',
          Kamis: 'Pesta penutup tema dan pemberian apresiasi',
        },
        created_at: now,
      },
    ],
    rpph: [
      {
        id: 'rpph-1', rppm_id: 'rppm-4', topic_id: 'topic-alam', class_id: 'cls-a',
        date: '2026-11-30', day: 'Senin', subtheme: 'Gejala Alam - Awan',
        objective: 'Anak mengenal awan dan mengetahui tempat awan berada',
        materials: 'Kertas tissue, lem, kertas warna, pensil',
        opening: 'Doa, salam, dan gerak tepuk jari',
        core_steps: [
          'Upacara bendera dan salam',
          'Sholat dhuha dan hafalan syahadat',
          'Mengenalkan awan dan tempat awan berada',
          'Membuat awan dari kertas tissue dan kertas warna',
        ],
        reflection: 'Anak diberi bintang kecil sebagai apresiasi',
        closing: 'Anak menceritakan perasaannya, diskusi, doa pulang, dan salam',
        created_at: now,
      },
      {
        id: 'rpph-2', rppm_id: 'rppm-4', topic_id: 'topic-alam', class_id: 'cls-a',
        date: '2026-12-01', day: 'Selasa', subtheme: 'Gejala Alam - Pelangi',
        objective: 'Anak mengenal warna-warna pelangi',
        materials: 'Kertas gambar, krayon, lem, kapas',
        opening: 'Doa, salam, dan bernyanyi lagu "Pelangi-Pelangi"',
        core_steps: [
          'Pengenalan warna pelangi dengan media gambar',
          'Mewarnai gambar pelangi',
          'Bermain kejar di halaman sekolah',
        ],
        reflection: 'Anak menunjukkan hasil karyanya di depan kelas',
        closing: 'Doa pulang dan salam',
        created_at: now,
      },
    ],
    students: [
      { id: 'std-1', class_id: 'cls-a', full_name: 'Aisyah Ramadhani', nickname: 'Aisyah', birth_date: '2023-04-05', parent_name: 'Ibu Ramadhani', created_at: now },
      { id: 'std-2', class_id: 'cls-a', full_name: 'Bintang Alfarizi', nickname: 'Bintang', birth_date: '2023-01-17', parent_name: 'Bapak Alfarizi', created_at: now },
      { id: 'std-3', class_id: 'cls-a', full_name: 'Cinta Maharani', nickname: 'Cinta', birth_date: '2023-09-02', parent_name: 'Ibu Maharani', created_at: now },
      { id: 'std-4', class_id: 'cls-b', full_name: 'Dafa Alfarizki', nickname: 'Dafa', birth_date: '2022-07-21', parent_name: 'Bapak Alfarizki', created_at: now },
      { id: 'std-5', class_id: 'cls-b', full_name: 'Elsa Nur Aisyah', nickname: 'Elsa', birth_date: '2022-03-11', parent_name: 'Ibu Nur Aisyah', created_at: now },
    ],
    anecdotes: [
      {
        id: 'anek-1', class_id: 'cls-a', student_id: 'std-1', date: '2026-11-30',
        aspect: 'motorik',
        description: 'Saat kegiatan membuat awan dari kertas tissue, Aisyah mampu menggunting dan menempel kertas dengan rapi. Ia tampak antusias dan mengikuti seluruh langkah kegiatan dengan tertib.',
        photos: [],
        created_by: 'prof-guru',
        created_at: now,
      },
      {
        id: 'anek-2', class_id: 'cls-a', student_id: 'std-2', date: '2026-12-01',
        aspect: 'bahasa',
        description: 'Saat menyanyikan lagu Pelangi-Pelangi, Bintang dapat menghafal lirik lagu dan menyebutkan warna pelangi dengan benar (merah, jingga, kuning, hijau, biru, nila, ungu).',
        photos: [],
        created_by: 'prof-guru',
        created_at: now,
      },
    ],
  };
}

/* ---------------------------------------------------------------- */
/* Penyimpanan                                                        */
/* ---------------------------------------------------------------- */
function loadDB() {
  const raw = localStorage.getItem(DB_KEY);
  if (raw) {
    try {
      return JSON.parse(raw);
    } catch {
      /* data rusak, isi ulang */
    }
  }
  const db = seed();
  saveDB(db);
  return db;
}

function saveDB(db) {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
  } catch {
    throw new Error('Penyimpanan demo penuh. Kurangi jumlah foto atau hubungkan Supabase.');
  }
}

function matches(row, filters) {
  return Object.entries(filters).every(([key, value]) => {
    if (value === undefined || value === null || value === '') return true;
    if (key.endsWith('_gte')) return String(row[key.slice(0, -5)] ?? '') >= String(value);
    if (key.endsWith('_lte')) return String(row[key.slice(0, -5)] ?? '') <= String(value);
    return String(row[key] ?? '') === String(value);
  });
}

function sortRows(rows, order) {
  const [field, dir] = String(order || 'created_at.asc').split('.');
  return [...rows].sort((a, b) => {
    const x = a[field] ?? '';
    const y = b[field] ?? '';
    const cmp = x < y ? -1 : x > y ? 1 : 0;
    return dir === 'desc' ? -cmp : cmp;
  });
}

/** Meniru ON DELETE CASCADE seperti di Supabase. */
function cascade(db, table, id) {
  if (table === 'classes') {
    db.topics.filter((t) => t.class_id === id).forEach((t) => cascade(db, 'topics', t.id));
    db.students = db.students.filter((s) => s.class_id !== id);
    db.anecdotes = db.anecdotes.filter((a) => a.class_id !== id);
  }
  if (table === 'topics') {
    db.rppm.filter((r) => r.topic_id === id).forEach((r) => cascade(db, 'rppm', r.id));
    db.rpph = db.rpph.filter((r) => r.topic_id !== id);
    db.topics = db.topics.filter((t) => t.id !== id);
  }
  if (table === 'rppm') {
    db.rpph = db.rpph.filter((r) => r.rppm_id !== id);
    db.rppm = db.rppm.filter((r) => r.id !== id);
  }
  if (table === 'students') {
    db.anecdotes = db.anecdotes.filter((a) => a.student_id !== id);
    db.students = db.students.filter((s) => s.id !== id);
  }
  if (table === 'semesters') {
    db.topics.filter((t) => t.semester_id === id).forEach((t) => cascade(db, 'topics', t.id));
    db.semesters = db.semesters.filter((s) => s.id !== id);
  }
}

/** Akun demo untuk tombol cepat di halaman login (login via OTP, tanpa sandi). */
export function demoAccounts() {
  return [
    { email: 'guru@paudlily.id', label: 'Guru Kelas A - Munik Rahayu' },
    { email: 'guru2@paudlily.id', label: 'Guru Kelas B - Siti Aminah' },
    { email: 'kepsek@paudlily.id', label: 'Kepala Sekolah' },
  ];
}

export const demoStore = {
  currentEmail: () => localStorage.getItem(CURRENT_KEY) || null,
  setCurrent: (email) =>
    email ? localStorage.setItem(CURRENT_KEY, email) : localStorage.removeItem(CURRENT_KEY),

  async list(table, filters = {}, order = 'created_at.asc') {
    await delay();
    const rows = (loadDB()[table] || []).filter((r) => matches(r, filters));
    return sortRows(rows, order).map((r) => ({ ...r }));
  },

  async create(table, data) {
    await delay();
    const db = loadDB();
    const row = { ...data, id: data.id || uuid(), created_at: new Date().toISOString() };
    db[table] = [row, ...(db[table] || [])];
    saveDB(db);
    return { ...row };
  },

  async update(table, id, patch) {
    await delay();
    const db = loadDB();
    const index = (db[table] || []).findIndex((r) => r.id === id);
    if (index < 0) throw new Error('Data tidak ditemukan');
    db[table][index] = { ...db[table][index], ...patch };
    saveDB(db);
    return { ...db[table][index] };
  },

  async remove(table, id) {
    await delay();
    const db = loadDB();
    cascade(db, table, id);
    saveDB(db);
    return null;
  },
};
