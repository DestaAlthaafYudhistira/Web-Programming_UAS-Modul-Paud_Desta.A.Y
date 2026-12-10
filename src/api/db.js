/**
 * Lapisan CRUD generik.
 * Mode Supabase : REST API PostgREST (fetch) - Read/Update/Delete by id.
 * Mode demo     : penyimpanan localStorage dengan antarmuka yang sama.
 */
import { DEMO_MODE } from './config';
import { apiFetch, buildQuery } from './rest';
import { demoStore } from './demo';

export async function list(table, { filters = {}, order = 'created_at.asc' } = {}) {
  if (DEMO_MODE) return demoStore.list(table, filters, order);
  const rows = await apiFetch(`/rest/v1/${table}${buildQuery(filters, order)}`);
  return rows || [];
}

export async function create(table, data) {
  if (DEMO_MODE) return demoStore.create(table, data);
  const rows = await apiFetch(`/rest/v1/${table}`, {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: data,
  });
  return rows?.[0] ?? data;
}

export async function update(table, id, patch) {
  if (DEMO_MODE) return demoStore.update(table, id, patch);
  const rows = await apiFetch(`/rest/v1/${table}?id=eq.${id}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=representation' },
    body: patch,
  });
  return rows?.[0] ?? patch;
}

export async function remove(table, id) {
  if (DEMO_MODE) return demoStore.remove(table, id);
  await apiFetch(`/rest/v1/${table}?id=eq.${id}`, { method: 'DELETE' });
  return null;
}
