/**
 * Pembungkus fetch untuk REST API Supabase (PostgREST + Auth + Storage).
 * Semua permintaan CRUD aplikasi melewati apiFetch() ini sehingga
 * penggunaan REST API (fetch + async/await) terpusat di satu tempat.
 */
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config';

const SESSION_KEY = 'sipaud_session';

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export function saveSession(session) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function loadSession() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY)) || null;
  } catch {
    return null;
  }
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}

export function bearerToken() {
  return loadSession()?.access_token || '';
}

/** Mencoba memperbarui token akses yang kedaluwarsa. */
async function tryRefresh() {
  const session = loadSession();
  if (!session?.refresh_token) return false;
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: session.refresh_token }),
    });
    if (!res.ok) return false;
    const data = await res.json();
    saveSession({
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      user: data.user || session.user,
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Permintaan REST umum ke Supabase.
 * Otomatis menempel header apikey + Bearer token dan mencoba refresh token sekali.
 */
export async function apiFetch(path, { method = 'GET', body, headers = {}, retry = true } = {}) {
  const res = await fetch(`${SUPABASE_URL}${path}`, {
    method,
    headers: {
      apikey: SUPABASE_ANON_KEY,
      ...(bearerToken() ? { Authorization: `Bearer ${bearerToken()}` } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  if (res.status === 401 && retry && loadSession()?.refresh_token) {
    const refreshed = await tryRefresh();
    if (refreshed) return apiFetch(path, { method, body, headers, retry: false });
    clearSession();
    throw new ApiError('Sesi berakhir. Silakan masuk kembali.', 401);
  }

  if (!res.ok) {
    let message = `Kesalahan server (${res.status})`;
    try {
      const j = await res.json();
      message = j.message || j.msg || j.error_description || j.error || message;
    } catch {
      /* respons bukan JSON */
    }
    throw new ApiError(message, res.status);
  }

  if (res.status === 204) return null;
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

/** Membangun query PostgREST dari filter objek + urutan. */
export function buildQuery(filters = {}, order) {
  const parts = [];
  for (const [key, value] of Object.entries(filters)) {
    if (value === undefined || value === null || value === '') continue;
    if (key.endsWith('_gte')) parts.push(`${key.slice(0, -5)}=gte.${value}`);
    else if (key.endsWith('_lte')) parts.push(`${key.slice(0, -5)}=lte.${value}`);
    else if (key.endsWith('_neq')) parts.push(`${key.slice(0, -5)}=neq.${encodeURIComponent(value)}`);
    else parts.push(`${key}=eq.${encodeURIComponent(value)}`);
  }
  if (order) parts.push(`order=${order}`);
  return parts.length ? `?${parts.join('&')}` : '';
}
