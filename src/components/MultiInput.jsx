import { useLayoutEffect, useRef } from 'react';
import Button from 'react-bootstrap/Button';
import Form from 'react-bootstrap/Form';
import InputGroup from 'react-bootstrap/InputGroup';

/**
 * MultiInput - input daftar dinamis untuk isian yang bisa lebih dari satu
 * (mis. sub-topik, tujuan pembelajaran, langkah kegiatan inti).
 *
 * Sebelumnya isian seperti ini memakai SATU textarea yang itemnya harus
 * dipisah per baris. Sekarang setiap item punya kolomnya sendiri:
 *  - tombol "+ Tambah ..." di bawah daftar menambah satu kolom baru,
 *  - tombol silang di kanan tiap kolom menghapus baris tersebut.
 *
 * Nilai berupa ARRAY string sehingga format penyimpanan (demo browser dan
 * Supabase) tidak berubah sama sekali.
 *
 * Props:
 *  - label      : judul isian (wajib)
 *  - value      : array string (boleh kosong => tampil 1 baris kosong)
 *  - onChange   : callback menerima array string baru
 *  - addLabel   : teks tombol tambah (default: "Tambah <label>")
 *  - placeholder: contoh isian (hanya tampil di baris pertama)
 *  - hint       : keterangan kecil di bawah isian
 *  - readOnly   : true => tampil sebagai daftar teks statis tanpa input
 *                  (dipakai kepala sekolah yang hanya melihat detail)
 *  - numbered   : di mode readOnly, daftar ditampilkan bernomor
 *  - multiline  : true => tiap baris berupa textarea yang ikut memanjang
 *                  mengikuti teks (dipakai untuk kalimat panjang seperti
 *                  tujuan pembelajaran / langkah kegiatan), sehingga teks
 *                  tidak terpotong seperti pada input satu baris.
 */
export default function MultiInput({
  label,
  value = [],
  onChange,
  addLabel,
  placeholder = '',
  hint,
  readOnly = false,
  numbered = false,
  multiline = false,
}) {
  const items = value.length ? value : [''];

  const setAt = (i, v) => onChange(items.map((x, idx) => (idx === i ? v : x)));

  const removeAt = (i) => {
    const next = items.filter((_, idx) => idx !== i);
    onChange(next.length ? next : ['']); // minimal selalu ada satu baris
  };

  const addRow = () => onChange([...items, '']);

  // --- mode lihat saja (kepala sekolah) ---
  if (readOnly) {
    const filled = items.map((s) => s.trim()).filter(Boolean);
    const ListTag = numbered ? 'ol' : 'ul';
    return (
      <Form.Group>
        <Form.Label>{label}</Form.Label>
        {filled.length ? (
          <ListTag className="multi-readonly small mb-0">
            {filled.map((it, i) => (
              <li key={i}>{it}</li>
            ))}
          </ListTag>
        ) : (
          <div className="text-muted small">Belum diisi</div>
        )}
        {hint && <Form.Text className="text-muted d-block mt-1">{hint}</Form.Text>}
      </Form.Group>
    );
  }

  // --- mode isi / ubah (guru) ---
  return (
    <Form.Group>
      <Form.Label>{label}</Form.Label>
      {items.map((item, i) => (
        <InputGroup key={i} className={i === items.length - 1 ? '' : 'mb-2'}>
          <AutoSizeControl
            multiline={multiline}
            value={item}
            placeholder={i === 0 ? placeholder : ''}
            onChange={(e) => setAt(i, e.target.value)}
            aria-label={`${label} ${i + 1}`}
          />
          <Button
            variant="outline-danger"
            onClick={() => removeAt(i)}
            disabled={items.length === 1 && !item.trim()}
            aria-label={`Hapus ${label} ${i + 1}`}
            title="Hapus baris ini"
          >
            <i className="bi bi-x-lg" style={{ pointerEvents: 'none' }} aria-hidden="true" />
          </Button>
        </InputGroup>
      ))}
      <Button variant="outline-secondary" size="sm" className="multi-add w-100 mt-2" onClick={addRow}>
        <i className="bi bi-plus-lg me-1" style={{ pointerEvents: 'none' }} aria-hidden="true" />{' '}
        {addLabel || `Tambah ${label}`}
      </Button>
      {hint && <Form.Text className="text-muted d-block mt-1">{hint}</Form.Text>}
    </Form.Group>
  );
}

/**
 * Kolom satu baris daftar. multiline=false => input biasa;
 * multiline=true => textarea yang tingginya mengikuti isi (auto-grow)
 * agar kalimat panjang tetap terbaca penuh, tidak terpotong.
 */
function AutoSizeControl({ multiline, ...props }) {
  const ref = useRef(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!multiline || !el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  });

  return (
    <Form.Control
      ref={ref}
      as={multiline ? 'textarea' : 'input'}
      rows={multiline ? 1 : undefined}
      className={multiline ? 'multi-line' : undefined}
      {...props}
    />
  );
}
