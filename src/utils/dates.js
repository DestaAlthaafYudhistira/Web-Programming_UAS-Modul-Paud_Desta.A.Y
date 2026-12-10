/** Utilitas tanggal (hari Senin-Kamis, minggu, bulan, semester). */

export const DAY_NAMES = ['Senin', 'Selasa', 'Rabu', 'Kamis'];

export const ASPECTS = [
  { value: 'agama', label: 'Nilai Agamawi & Moral', color: 'primary' },
  { value: 'motorik', label: 'Fisik Motorik', color: 'success' },
  { value: 'kognitif', label: 'Kognitif', color: 'info' },
  { value: 'bahasa', label: 'Bahasa', color: 'warning' },
  { value: 'sosial', label: 'Sosial Emosional', color: 'danger' },
  { value: 'seni', label: 'Seni & Kreativitas', color: 'secondary' },
];

export const aspectLabel = (value) =>
  (ASPECTS.find((a) => a.value === value) || {}).label || value || '-';

export const aspectColor = (value) =>
  (ASPECTS.find((a) => a.value === value) || {}).color || 'secondary';

const parseD = (iso) => new Date(`${iso}T00:00:00`);

export const toISO = (d) =>
  new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);

export const todayISO = () => toISO(new Date());

export const addDays = (iso, n) => {
  const d = parseD(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
};

export const addMonths = (iso, n) => {
  const d = parseD(iso);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, lastDay));
  return toISO(d);
};

export const diffDays = (startISO, endISO) =>
  Math.round((parseD(endISO) - parseD(startISO)) / 86400000);

export const fmtID = (iso) =>
  iso
    ? parseD(iso).toLocaleDateString('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : '-';

export const fmtShort = (iso) =>
  iso
    ? parseD(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
    : '-';

export const dayNameOf = (iso) =>
  ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'][parseD(iso).getDay()];

export const monthLabel = (iso) =>
  parseD(iso).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });

/** Daftar bulan (dengan rentang ISO) di antara dua tanggal. */
export const monthsBetween = (startISO, endISO) => {
  const out = [];
  let cursor = parseD(startISO);
  const end = parseD(endISO);
  while (cursor <= end) {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    out.push({
      label: cursor.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }),
      start: toISO(new Date(year, month, 1)),
      end: toISO(new Date(year, month + 1, 0)),
    });
    cursor = new Date(year, month + 1, 1);
  }
  return out;
};

export const semesterLabel = (sem) =>
  sem ? `${sem.year_label} - Semester ${sem.term}` : '-';

/** Semester yang sedang berjalan pada daftar semester. */
export const activeSemesterOf = (semesters) => {
  const today = todayISO();
  return (
    (semesters || []).find((s) => s.start_date <= today && today <= s.end_date) ||
    (semesters || [])[0] ||
    null
  );
};

/**
 * Minggu Senin-Kamis di antara rentang topik (untuk RPPM).
 * Minggu ke-1 dimulai dari Senin pertama pada/ setelah tanggal mulai topik.
 */
export function weeksInRange(startISO, endISO) {
  const out = [];
  let d = parseD(startISO);
  const dow = d.getDay(); // 0 = Minggu, 1 = Senin
  if (dow !== 1) d.setDate(d.getDate() + (dow === 0 ? 1 : 8 - dow));
  let weekNumber = 1;
  while (toISO(d) <= endISO) {
    const start = toISO(d);
    out.push({ week_number: weekNumber, start_date: start, end_date: addDays(start, 3) });
    d.setDate(d.getDate() + 7);
    weekNumber += 1;
  }
  return out;
}
