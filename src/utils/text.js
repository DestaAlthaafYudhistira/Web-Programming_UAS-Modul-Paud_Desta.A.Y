/** Util teks kecil yang dipakai form input daftar (MultiInput). */

/**
 * Pecah teks berbaris (dipisah "\n") menjadi array item yang rapi.
 * Toleran terhadap array (langsung dibersihkan) dan nilai kosong/null,
 * sehingga aman untuk data lama maupun jsonb dari Supabase.
 * Dipakai saat memuat data lama yang masih berupa satu teks panjang.
 */
export const splitLines = (value) =>
  Array.isArray(value)
    ? value.map((s) => String(s).trim()).filter(Boolean)
    : String(value || '')
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);

/**
 * Gabung array item menjadi satu teks berbaris.
 * Dipakai menyimpan kolom yang format simpannya masih string
 * (mis. rencana kegiatan per hari pada RPPM).
 */
export const joinLines = (arr) =>
  (arr || [])
    .map((s) => s.trim())
    .filter(Boolean)
    .join('\n');

/**
 * Ambil hanya item yang tidak kosong dari sebuah array.
 */
export const cleanList = (arr) =>
  (Array.isArray(arr) ? arr : []).map((s) => String(s).trim()).filter(Boolean);
