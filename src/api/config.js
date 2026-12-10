/**
 * Konfigurasi koneksi Supabase & identitas aplikasi.
 *
 * Jika VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY tidak diisi,
 * aplikasi otomatis berjalan dalam MODE DEMO:
 * seluruh data (termasuk foto) tersimpan di localStorage browser,
 * sehingga aplikasi bisa langsung dicoba tanpa konfigurasi.
 * Ketika env terisi, seluruh CRUD memakai REST API Supabase (fetch).
 */
export const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || '')
  .trim()
  .replace(/\/+$/, '');

export const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

export const SCHOOL_NAME = (import.meta.env.VITE_SCHOOL_NAME || 'Pos PAUD Lily').trim();

// Email yang otomatis mendapat peran kepala sekolah saat login pertama kali.
export const KEPSEK_EMAILS = (import.meta.env.VITE_KEPSEK_EMAILS || 'kepsek@paudlily.id')
  .split(',')
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);

export const DEMO_MODE =
  !SUPABASE_URL || !SUPABASE_ANON_KEY || import.meta.env.VITE_DEMO_MODE === 'true';
