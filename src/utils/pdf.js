/**
 * Pembuatan laporan PDF (jsPDF + jspdf-autotable):
 *  1. exportTopicReport   -> Laporan gabungan Topik/Modul + RPPM + RPPH
 *  2. exportAnekdotReport -> Laporan Catatan Anekdot satu semester (dengan foto)
 *  3. exportTeacherSemesterReport -> Laporan lengkap guru per semester
 *  4. exportPlannerReport -> Matriks Topik/Modul per bulan untuk Kepsek
 */
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { addDays, DAY_NAMES, fmtID, fmtShort, monthLabel } from './dates';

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

function sectionHeading(c, title) {
  c.need(12);
  c.doc.setFont('helvetica', 'bold');
  c.doc.setFontSize(10);
  c.doc.setTextColor(...INK);
  c.doc.text(title, M, c.y);
  c.y += 6;
}

function reportTable(c, { head, body, columnStyles }) {
  autoTable(c.doc, {
    startY: c.y,
    theme: 'grid',
    styles: {
      fontSize: 8.5,
      cellPadding: 2,
      textColor: [0, 0, 0],
      lineColor: [0, 0, 0],
      lineWidth: 0.15,
      overflow: 'linebreak',
      valign: 'top',
    },
    headStyles: {
      fillColor: [0, 0, 0],
      textColor: [255, 255, 255],
      lineColor: [0, 0, 0],
    },
    ...(head ? { head } : {}),
    body,
    columnStyles,
  });
  c.y = c.doc.lastAutoTable.finalY + 4;
}

const lines = (values) =>
  Array.isArray(values) && values.length ? values.map((value) => `- ${value}`).join('\n') : '-';

function appendTopicReport(c, {
  school,
  className,
  semesterLabel,
  teacherName,
  topic,
  rppmList = [],
  rpphList = [],
}) {
  sectionHeading(c, 'A. INFORMASI UMUM');
  reportTable(c, {
    body: [
      ['Nama', teacherName || '-'],
      ['Asal Sekolah', school || '-'],
      ['Alokasi Waktu', `${fmtShort(topic.start_date)} - ${fmtShort(topic.end_date)}`],
      ['Semester', semesterLabel || '-'],
      ['Kelompok', className || '-'],
      ['Topik/Subtopik', `${topic.title || '-'}${(topic.subtopics || []).length ? ` / ${topic.subtopics.join(', ')}` : ''}`],
      ['Tujuan Umum/Deskripsi', topic.description || '-'],
    ],
    columnStyles: { 0: { cellWidth: 42 }, 1: { cellWidth: CONTENT_W - 42 } },
  });

  sectionHeading(c, 'B. RENCANA PERSIAPAN PEMBELAJARAN MINGGUAN (RPPM)');
  if (!rppmList.length) {
    reportTable(c, { body: [['Informasi', 'Belum ada RPPM untuk topik ini.']] });
  }
  for (const week of rppmList) {
    sectionHeading(c, `RPPM - MINGGU KE-${week.week_number}`);
    reportTable(c, {
      body: [
        ['Topik', topic.title || '-'],
        ['Subtopik', week.subtheme || '-'],
        ['Semester', semesterLabel || '-'],
        ['Kelompok', className || '-'],
        ['Minggu/Tanggal', `${fmtShort(week.start_date)} - ${fmtShort(week.end_date)}`],
        ['Tujuan Pembelajaran', lines(week.learning_goals)],
      ],
      columnStyles: { 0: { cellWidth: 42 }, 1: { cellWidth: CONTENT_W - 42 } },
    });

    const activities = DAY_NAMES.map((day, index) => {
      const date = addDays(week.start_date, index);
      const daily = rpphList.find(
        (entry) => entry.rppm_id === week.id && entry.date === date,
      );
      const dailyCore = Array.isArray(daily?.core_steps)
        ? lines(daily.core_steps)
        : daily?.core_steps;
      const coreSteps = dailyCore && dailyCore !== '-'
        ? dailyCore
        : (week.activities || {})[day] || '-';
      return [
        `${day}\n${fmtShort(date)}`,
        daily?.opening || '-',
        coreSteps,
        daily?.closing || '-',
      ];
    });
    reportTable(c, {
      head: [['Hari/Tanggal', 'Pembukaan', 'Inti', 'Penutup']],
      body: activities,
      columnStyles: {
        0: { cellWidth: 32 },
        1: { cellWidth: 43 },
        2: { cellWidth: 65 },
        3: { cellWidth: CONTENT_W - 140 },
      },
    });
  }

  sectionHeading(c, 'C. RENCANA PELAKSANAAN PEMBELAJARAN HARIAN (RPPH)');
  const sortedRpph = [...rpphList].sort((a, b) => (a.date < b.date ? -1 : 1));
  if (!sortedRpph.length) {
    reportTable(c, { body: [['Informasi', 'Belum ada RPPH untuk topik ini.']] });
  }
  for (const daily of sortedRpph) {
    const week = rppmList.find((entry) => entry.id === daily.rppm_id);
    sectionHeading(c, `RPPH - ${daily.day || ''} ${fmtShort(daily.date)}`);
    reportTable(c, {
      body: [
        ['Semester/Bulan/Minggu', `${semesterLabel || '-'} / ${monthLabel(daily.date)} / ${week ? `Minggu ke-${week.week_number}` : '-'}`],
        ['Hari/Tanggal', `${daily.day || '-'} / ${fmtShort(daily.date)}`],
        ['Kelompok', className || '-'],
        ['Topik/Subtopik', `${topic.title || '-'} / ${daily.subtheme || week?.subtheme || '-'}`],
      ],
      columnStyles: { 0: { cellWidth: 42 }, 1: { cellWidth: CONTENT_W - 42 } },
    });
    reportTable(c, {
      body: [
        [{ content: 'Tujuan Kegiatan', colSpan: 2, styles: { halign: 'center', fontStyle: 'bold' } }],
        [{ content: daily.objective || '-', colSpan: 2 }],
        [{ content: 'Alat dan Bahan', colSpan: 2, styles: { halign: 'center', fontStyle: 'bold' } }],
        [{ content: daily.materials || '-', colSpan: 2 }],
        [{ content: 'Langkah Kegiatan', colSpan: 2, styles: { halign: 'center', fontStyle: 'bold' } }],
        ['Pembukaan', daily.opening || '-'],
        ['Inti', Array.isArray(daily.core_steps) ? lines(daily.core_steps) : daily.core_steps || '-'],
        ['Refleksi', daily.reflection || '-'],
        ['Penutup', daily.closing || '-'],
      ],
      columnStyles: { 0: { cellWidth: 42 }, 1: { cellWidth: CONTENT_W - 42 } },
    });
  }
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
  titleBlock(c, school, 'MODUL AJAR KELOMPOK', topic.title);
  appendTopicReport(c, {
    school,
    className,
    semesterLabel,
    teacherName,
    topic,
    rppmList: rppmList || [],
    rpphList: rpphList || [],
  });

  signatureBlock(c, { kepsekName, guruName: teacherName });
  footers(doc, school);
  doc.save(`Laporan-Topik-${slug(topic.title)}-${slug(className)}.pdf`);
}

export function exportTeacherSemesterReport({
  school,
  semesterLabel,
  teacherName,
  topicReports,
}) {
  const doc = newDoc();
  const c = cursor(doc);
  titleBlock(c, school, 'SUSUNAN TOPIK/MODUL PEMBELAJARAN', semesterLabel);

  topicReports.forEach((report, index) => {
    if (index > 0) {
      doc.addPage();
      c.y = M;
    }
    sectionHeading(c, 'MODUL AJAR KELOMPOK');
    c.text(report.topic.title || '-', { size: 11, bold: true });
    appendTopicReport(c, {
      school,
      className: report.className,
      semesterLabel,
      teacherName,
      topic: report.topic,
      rppmList: report.rppmList,
      rpphList: report.rpphList,
    });
  });

  signatureBlock(c, { guruName: teacherName });
  footers(doc, school);
  doc.save(`Laporan-Pembelajaran-${slug(semesterLabel)}-${slug(teacherName)}.pdf`);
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
