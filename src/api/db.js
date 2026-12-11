/**
 * Lapisan CRUD generik via REST API PostgREST Supabase (fetch).
 * Semua operasi otomatis melewati api/scope (isolasi data per kelas).
 */
import { apiFetch, buildQuery } from './rest';
import { initScope, scopeRows, assertWrite } from './scope';

async function rawList(table, { filters = {}, order = 'created_at.asc' } = {}) {
  const rows = await apiFetch(`/rest/v1/${table}${buildQuery(filters, order)}`);
  return rows || [];
}

async function rawById(table, id) {
  if (!id) return null;
  return (await rawList(table, { filters: { id } }))[0] || null;
}

initScope({ listRaw: rawList });

export async function list(table, opts) {
  return scopeRows(table, await rawList(table, opts));
}

export async function create(table, data) {
  await assertWrite(table, data, rawById);
  const rows = await apiFetch(`/rest/v1/${table}`, {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: data,
  });
  return rows?.[0] ?? data;
}

export async function update(table, id, patch) {
  await assertWrite(table, { id, ...patch }, rawById);
  const rows = await apiFetch(`/rest/v1/${table}?id=eq.${id}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=representation' },
    body: patch,
  });
  return rows?.[0] ?? patch;
}

export async function remove(table, id) {
  await assertWrite(table, { id }, rawById);
  await apiFetch(`/rest/v1/${table}?id=eq.${id}`, { method: 'DELETE' });
  return null;
}
