/**
 * Pembuatan laporan PDF (jsPDF + jspdf-autotable):
 *  1. exportTopicReport   -> Laporan gabungan Topik/Modul + RPPM + RPPH
 *  2. exportAnekdotReport -> Laporan Catatan Anekdot satu semester (dengan foto)
 *  3. exportPlannerReport -> Susunan Topik/Modul per bulan dalam satu semester
 */
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { fmtID, fmtShort, monthLabel } from './dates';

const M = 16; // margin mm
const PAGE_H = 297;
const CONTENT_W = 210 - M * 2;
const BRAND = [216, 59, 125];
const INK = [30, 41, 59];
const GRAY = [110, 124, 140];

const slug = (s) =>
  String(s || 'laporan')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);

function newDoc() {
  return new jsPDF({ unit: 'mm', format: 'a4' });
}

/** Kursor penulisan dengan penanganan pergantian halaman otomatis. */
function cursor(doc) {
  const c = { doc, y: M };
  c.need = (h) => {
    if (c.y + h > PAGE_H - M - 10) {
      doc.addPage();
      c.y = M;
    }
    return c;
  };
  c.text = (str, opts = {}) => {
    const {
      size = 10, bold = false, indent = 0, color = INK, gap = 2, width = CONTENT_W - indent,
    } = opts;
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(String(str ?? ''), width) || [''];
    lines.forEach((line) => {
      c.need(size * 0.45 + gap);
      doc.text(line, M + indent, c.y);
      c.y += size * 0.45 + gap;
    });
    return c;
  };
  c.space = (h = 4) => {
    c.y += h;
  };
  return c;
}

function titleBlock(c, school, title, subtitle) {
  const doc = c.doc;
  c.need(26);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(...BRAND);
  doc.text(String(school || 'PAUD').toUpperCase(), 105, c.y, { align: 'center' });
  c.y += 7.5;
  doc.setFontSize(12.5);
  doc.setTextColor(...INK);
  doc.text(title, 105, c.y, { align: 'center' });
  c.y += 6;
  if (subtitle) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(...GRAY);
    doc.text(subtitle, 105, c.y, { align: 'center' });
    c.y += 5;
  }
  doc.setDrawColor(...BRAND);
  doc.setLineWidth(0.5);
  doc.line(M, c.y, 210 - M, c.y);
  c.y += 6;
}

function footers(doc, school) {
  const total = doc.getNumberOfPages();
  const printed = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  for (let i = 1; i <= total; i += 1) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...GRAY);
    doc.text(`${school} - dicetak ${printed}`, M, PAGE_H - 8);
    doc.text(`Halaman ${i}/${total}`, 210 - M, PAGE_H - 8, { align: 'right' });
  }
}

function signatureBlock(c, { kepsekName = '', guruName = '' }) {
  c.need(46);
  const doc = c.doc;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(...INK);
  doc.text('Mengetahui,', 105, c.y, { align: 'center' });
  c.y += 5.5;
  doc.text('Kepala Sekolah', 52, c.y, { align: 'center' });
  doc.text('Guru Kelompok', 158, c.y, { align: 'center' });
  c.y += 26;
  doc.setFontSize(9.5);
  doc.text(`( ${kepsekName || '.......................................'} )`, 52, c.y, { align: 'center' });
  doc.text(`( ${guruName || '.......................................'} )`, 158, c.y, { align: 'center' });
  c.y += 8;
}

async function toDataUrl(url) {
  if (!url) return null;
  if (url.startsWith('data:')) return url;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

function imageDims(dataUrl) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

/** Menggambar maksimal `max` foto (2 per baris) pada posisi kursor. */
async function drawPhotos(c, photos, max = 4) {
  const urls = (photos || []).slice(0, max);
  if (!urls.length) return;
  const items = [];
  for (const url of urls) {
    const dataUrl = await toDataUrl(url);
    if (!dataUrl) continue;
    const dims = await imageDims(dataUrl);
    if (!dims) continue;
    items.push({ dataUrl, ratio: dims.h / dims.w });
  }
  if (!items.length) return;

  const perRow = 2;
  const rows = Math.ceil(items.length / perRow);
  c.need(rows * 40 + 6);
  const x0 = M + 4;
  const slotW = 210 - M - x0;
  items.forEach((item, i) => {
    const col = i % perRow;
    const row = Math.floor(i / perRow);
    let w = 42;
    let h = w * item.ratio;
    if (h > 36) {
      h = 36;
      w = h / item.ratio;
    }
    const x = x0 + col * (slotW / perRow);
    const y = c.y + row * 39;
    try {
      c.doc.addImage(item.dataUrl, 'JPEG', x, y, w, h);
    } catch {
      /* lewati foto yang gagal dirender */
    }
  });
  c.y += rows * 39 + 2;
}

/* ================================================================ */
/* 1. Laporan gabungan Topik/Modul + RPPM + RPPH                      */
/* ================================================================ */
export async function exportTopicReport({
  school,
  className,
  semesterLabel,
  teacherName,
  kepsekName,
  topic,
  rppmList,
  rpphList,
}) {
  const doc = newDoc();
  const c = cursor(doc);
  titleBlock(c, school, 'LAPORAN PERENCANAAN PEMBELAJARAN', 'Topik/Modul - RPPM - RPPH');

  autoTable(doc, {
    startY: c.y,
    theme: 'grid',
    styles: { fontSize: 8.5, cellWidth: 'wrap', textColor: [0, 0, 0], lineColor: [0, 0, 0] },
    headStyles: { fillColor: [0, 0, 0], textColor: [255, 255, 255], lineColor: [0, 0, 0] },
    head: [['Keterangan', 'Rincian']],
    body: [
      ['Kelas / Kelompok', className || '-'],
      ['Tahun Ajaran', semesterLabel || '-'],
      ['Guru', teacherName || '-'],
      ['Topik / Modul', topic.title],
      ['Rentang', `${fmtID(topic.start_date)} s.d. ${fmtID(topic.end_date)}`],
      ['Sub-topik', (topic.subtopics || []).join('; ') || '-'],
      ['Deskripsi', topic.description || '-'],
    ],
  });
  c.y = doc.lastAutoTable.finalY + 8;

  c.text('RINGKASAN RPPM (MINGGU 1 S.D. MINGGU TERAKHIR)', { size: 11, bold: true, color: BRAND });
  autoTable(doc, {
    startY: c.y + 2,
    theme: 'grid',
    styles: { fontSize: 8.5, textColor: [0, 0, 0], lineColor: [0, 0, 0] },
    headStyles: { fillColor: [0, 0, 0], textColor: [255, 255, 255], lineColor: [0, 0, 0] },
    head: [['Mgg', 'Rentang (Senin-Kamis)', 'Fokus Sub-tema', 'RPPH']],
    body: (rppmList || []).map((w) => [
      String(w.week_number),
      `${fmtShort(w.start_date)} - ${fmtShort(w.end_date)}`,
      w.subtheme || '-',
      String((rpphList || []).filter((h) => h.rppm_id === w.id).length),
    ]),
  });
  c.y = doc.lastAutoTable.finalY + 8;

  c.text('RINCIAN RPPM MINGGUAN', { size: 11, bold: true, color: BRAND });
  c.space(2);
  for (const w of rppmList || []) {
    c.need(26);
    c.text(
      `Minggu ke-${w.week_number} (${fmtShort(w.start_date)} - ${fmtShort(w.end_date)}) - Fokus: ${w.subtheme || '-'}`,
      { size: 10.5, bold: true },
    );
    (w.learning_goals || []).forEach((g, i) => c.text(`${i + 1}. ${g}`, { indent: 4, size: 9 }));
    const acts = w.activities || {};
    ['Senin', 'Selasa', 'Rabu', 'Kamis'].forEach((day) => {
      // satu hari bisa berisi lebih dari satu kegiatan (dipisah baris)
      const lines = (acts[day] || '')
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      if (lines.length <= 1) {
        c.text(`${day} : ${lines[0] || '-'}`, { indent: 4, size: 9 });
      } else {
        c.text(`${day} :`, { indent: 4, size: 9 });
        lines.forEach((l) => c.text(`- ${l}`, { indent: 8, size: 9 }));
      }
    });
    c.space(3);
  }

  c.text('RINCIAN RPPH HARIAN (SENIN-KAMIS)', { size: 11, bold: true, color: BRAND });
  c.space(2);
  const rpphSorted = [...(rpphList || [])].sort((a, b) => (a.date < b.date ? -1 : 1));
  if (!rpphSorted.length) {
    c.text('Belum ada RPPH yang dibuat untuk topik ini.', { indent: 4, size: 9, color: GRAY });
  }
  for (const h of rpphSorted) {
    c.need(32);
    c.text(`${fmtID(h.date)} - ${h.subtheme || '-'}`, { size: 10.5, bold: true });
    c.text(`Tujuan: ${h.objective || '-'}`, { indent: 4, size: 9 });
    c.text(`Alat & bahan: ${h.materials || '-'}`, { indent: 4, size: 9 });
    c.text(`Kegiatan pembukaan: ${h.opening || '-'}`, { indent: 4, size: 9 });
    c.text('Kegiatan inti:', { indent: 4, size: 9, bold: true });
    (h.core_steps || []).forEach((step, i) => c.text(`${i + 1}. ${step}`, { indent: 8, size: 9 }));
    c.text(`Refleksi: ${h.reflection || '-'}`, { indent: 4, size: 9 });
    c.text(`Penutup: ${h.closing || '-'}`, { indent: 4, size: 9 });
    c.space(3);
  }

  signatureBlock(c, { kepsekName, guruName: teacherName });
  footers(doc, school);
  doc.save(`Laporan-Topik-${slug(topic.title)}-${slug(className)}.pdf`);
}

/* ================================================================ */
/* 2. Laporan Catatan Anekdot satu semester (dengan foto)            */
/* ================================================================ */
export async function exportAnekdotReport({
  school,
  className,
  semesterLabel,
  teacherName,
  kepsekName,
  entries,
  studentsById,
}) {
  const doc = newDoc();
  const c = cursor(doc);
  titleBlock(c, school, 'LAPORAN CATATAN ANEKDOT', 'Rekap satu semester');

  const nameOf = (id) => (studentsById[id] || {}).full_name || '-';
  const totalPhotos = (entries || []).reduce((s, e) => s + (e.photos || []).length, 0);

  autoTable(doc, {
    startY: c.y,
    theme: 'grid',
    styles: { fontSize: 8.5, cellWidth: 'wrap', textColor: [0, 0, 0], lineColor: [0, 0, 0] },
    headStyles: { fillColor: [0, 0, 0], textColor: [255, 255, 255], lineColor: [0, 0, 0] },
    head: [['Keterangan', 'Rincian']],
    body: [
      ['Kelas / Kelompok', className || '-'],
      ['Semester', semesterLabel || '-'],
      ['Guru', teacherName || '-'],
      ['Jumlah catatan', String((entries || []).length)],
      ['Jumlah foto', String(totalPhotos)],
    ],
  });
  c.y = doc.lastAutoTable.finalY + 8;

  if (!entries || !entries.length) {
    c.text('Belum ada catatan anekdot pada semester ini.', { size: 9.5, color: GRAY });
  }

  let currentMonth = '';
  for (const e of entries) {
    const month = monthLabel(e.date);
    if (month !== currentMonth) {
      c.need(20);
      c.text(month.toUpperCase(), { size: 10.5, bold: true, color: BRAND });
      c.space(2);
      currentMonth = month;
    }
    c.need(24);
    c.text(`${fmtID(e.date)} - ${nameOf(e.student_id)}`, { size: 10, bold: true });
    c.text(e.description || '-', { indent: 4, size: 9 });
    if ((e.photos || []).length) {
      await drawPhotos(c, e.photos, 4);
    }
    c.space(3);
  }

  signatureBlock(c, { kepsekName, guruName: teacherName });
  footers(doc, school);
  doc.save(`Catatan-Anekdot-${slug(semesterLabel)}-${slug(className)}.pdf`);
}

/* ================================================================ */
/* 3. Susunan Topik/Modul per bulan dalam satu semester               */
/* ================================================================ */
export function exportPlannerReport({
  school,
  semesterLabel,
  classes,
  topics,
  months,
  kepsekName,
}) {
  const doc = newDoc();
  const c = cursor(doc);
  titleBlock(c, school, 'SUSUNAN TOPIK/MODUL PEMBELAJARAN', 'Per bulan - satu semester');

  const overlap = (topic, month) =>
    topic.start_date <= month.end && topic.end_date >= month.start;

  autoTable(doc, {
    startY: c.y,
    theme: 'grid',
    styles: { fontSize: 8.5, cellWidth: 'wrap', valign: 'top', textColor: [0, 0, 0], lineColor: [0, 0, 0] },
    headStyles: { fillColor: [0, 0, 0], textColor: [255, 255, 255], lineColor: [0, 0, 0] },
    head: [['Bulan', ...classes.map((cl) => cl.name)]],
    body: (months || []).map((month) => [
      month.label,
      ...classes.map(
        (cl) =>
          topics
            .filter((t) => t.class_id === cl.id && overlap(t, month))
            .map((t) => `${t.title} (${fmtShort(t.start_date)} - ${fmtShort(t.end_date)})`)
            .join('\n') || '-',
      ),
    ]),
  });
  c.y = doc.lastAutoTable.finalY + 8;

  signatureBlock(c, { kepsekName, guruName: '' });
  footers(doc, school);
  doc.save(`Susunan-Topik-${slug(semesterLabel)}.pdf`);
}
