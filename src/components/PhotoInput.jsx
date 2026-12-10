import { useRef, useState } from 'react';
import Button from 'react-bootstrap/Button';
import Spinner from 'react-bootstrap/Spinner';
import { useToast } from '../context/ToastContext';
import { compressToDataUrl } from '../utils/compress';

/**
 * Pemilih foto dengan kompresi otomatis sebelum disimpan.
 * items: { src, isNew } - src berupa dataURL (baru) atau URL (sudah tersimpan).
 */
export default function PhotoInput({ photos, onChange, max = 6 }) {
  const toast = useToast();
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);

  async function onPick(event) {
    const files = [...(event.target.files || [])];
    event.target.value = '';
    if (!files.length) return;

    setBusy(true);
    try {
      const room = Math.max(0, max - photos.length);
      const picked = files.slice(0, room);
      if (picked.length < files.length) {
        toast('warning', `Maksimal ${max} foto per catatan - foto tambahan diabaikan`);
      }
      if (!picked.length) return;
      const dataUrls = await Promise.all(picked.map((f) => compressToDataUrl(f)));
      onChange([...photos, ...dataUrls.map((src) => ({ src, isNew: true }))]);
    } catch (err) {
      toast('danger', `Gagal memproses gambar: ${err.message || err}`);
    } finally {
      setBusy(false);
    }
  }

  function removeAt(index) {
    onChange(photos.filter((_, i) => i !== index));
  }

  return (
    <div>
      <div className="d-flex align-items-center gap-2 flex-wrap">
        <Button
          type="button"
          variant="outline-primary"
          size="sm"
          onClick={() => inputRef.current?.click()}
          disabled={busy || photos.length >= max}
        >
          {busy ? <Spinner size="sm" animation="border" /> : <i className="bi bi-camera" aria-hidden="true" />}{' '}
          {busy ? 'Mengompresi...' : 'Pilih Foto'}
        </Button>
        <span className="text-muted small">
          {photos.length}/{max} foto - otomatis dikompresi
        </span>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={onPick}
        />
      </div>

      {photos.length > 0 && (
        <div className="d-flex flex-wrap gap-3 mt-2">
          {photos.map((item, i) => (
            <div key={`${i}-${item.src?.slice(0, 40)}`} className="photo-wrap">
              <img src={item.src} alt={`Foto ${i + 1}`} className="photo-thumb" loading="lazy" />
              <Button
                type="button"
                size="sm"
                variant="danger"
                className="photo-remove rounded-circle py-0 px-1"
                onClick={() => removeAt(i)}
                aria-label="Hapus foto"
              >
                x
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
