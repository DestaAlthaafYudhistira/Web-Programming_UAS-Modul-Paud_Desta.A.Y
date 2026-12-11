/**
 * Lapisan CRUD generik.
 * Mode Supabase : REST API PostgREST (fetch) - Read/Update/Delete by id.
 * Mode demo     : penyimpanan localStorage dengan antarmuka yang sama.
 * Semua operasi otomatis melewati api/scope (isolasi data per kelas).
 */
import { DEMO_MODE } from './config';
import { apiFetch, buildQuery } from './rest';
import { demoStore } from './demo';
import { initScope, scopeRows, assertWrite } from './scope';

async function rawList(table, { filters = {}, order = 'created_at.asc' } = {}) {
  if (DEMO_MODE) return demoStore.list(table, filters, order);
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
  if (DEMO_MODE) return demoStore.create(table, data);
  const rows = await apiFetch(`/rest/v1/${table}`, {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: data,
  });
  return rows?.[0] ?? data;
}

export async function update(table, id, patch) {
  await assertWrite(table, { id, ...patch }, rawById);
  if (DEMO_MODE) return demoStore.update(table, id, patch);
  const rows = await apiFetch(`/rest/v1/${table}?id=eq.${id}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=representation' },
    body: patch,
  });
  return rows?.[0] ?? patch;
}

export async function remove(table, id) {
  await assertWrite(table, { id }, rawById);
  if (DEMO_MODE) return demoStore.remove(table, id);
  await apiFetch(`/rest/v1/${table}?id=eq.${id}`, { method: 'DELETE' });
  return null;
}
