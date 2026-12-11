/**
 * Unggah foto ke Supabase Storage (bucket "anekdot").
 * Hasil kompresi (dataURL) diubah menjadi blob lalu dikirim ke Storage;
 * yang disimpan di database adalah URL publik foto tersebut.
 */
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config';
import { bearerToken } from './rest';

export async function uploadPhoto(dataUrl) {
  const match = /^data:image\/(\w+)/.exec(dataUrl || '');
  const ext = match ? (match[1] === 'jpeg' ? 'jpg' : match[1]) : 'jpg';
  const blob = await (await fetch(dataUrl)).blob();
  const path = `anekdot/${crypto.randomUUID()}.${ext}`;

  const res = await fetch(`${SUPABASE_URL}/storage/v1/object/${path}`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${bearerToken()}`,
      'Content-Type': 'application/octet-stream',
      'x-upsert': 'true',
    },
    body: blob,
  });

  if (!res.ok) {
    let message = 'Gagal mengunggah foto ke Supabase Storage';
    try {
      const j = await res.json();
      message = j.message || message;
    } catch {
      /* respons bukan JSON */
    }
    throw new Error(message);
  }
  return `${SUPABASE_URL}/storage/v1/object/public/${path}`;
}
