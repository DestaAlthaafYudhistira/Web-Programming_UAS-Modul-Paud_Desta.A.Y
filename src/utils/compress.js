/** Kompresi gambar di sisi klien sebelum disimpan/diunggah. */
import imageCompression from 'browser-image-compression';
import { DEMO_MODE } from '../api/config';

/**
 * Mengompresi File gambar menjadi dataURL JPEG.
 * Mode demo memakai target lebih kecil agar hemat kuota localStorage.
 */
export async function compressToDataUrl(file) {
  const options = {
    maxSizeMB: DEMO_MODE ? 0.12 : 0.3,
    maxWidthOrHeight: DEMO_MODE ? 800 : 1280,
    useWebWorker: true,
    fileType: 'image/jpeg',
    initialQuality: 0.8,
  };
  try {
    const compressed = await imageCompression(file, options);
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(compressed);
    });
  } catch {
    // Fallback: baca berkas apa adanya bila kompresi gagal.
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }
}
