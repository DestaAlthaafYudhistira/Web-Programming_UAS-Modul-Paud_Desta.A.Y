/**
 * Konfigurasi koneksi Supabase & identitas aplikasi.
 *
 * VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY WAJIB diisi melalui file .env
 * (salin dari .env.example, Project Settings -> API). Seluruh operasi
 * CRUD, autentikasi OTP, dan unggah foto memakai REST API Supabase (fetch).
 */
export const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || '')
  .trim()
  .replace(/\/+$/, '');

export const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

export const SCHOOL_NAME = (import.meta.env.VITE_SCHOOL_NAME || 'Pos Paud Lily').trim();

// Email yang otomatis mendapat peran kepala sekolah saat login pertama kali.
export const KEPSEK_EMAILS = (import.meta.env.VITE_KEPSEK_EMAILS || 'kepsek@paudlily.id')
  .split(',')
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);

/** true bila .env sudah diisi; dipakai App.jsx untuk layar peringatan konfigurasi. */
export const SUPABASE_READY = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
