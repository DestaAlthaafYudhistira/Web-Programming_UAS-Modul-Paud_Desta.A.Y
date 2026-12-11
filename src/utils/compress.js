/** Kompresi gambar di sisi klien sebelum disimpan/diunggah. */
import imageCompression from 'browser-image-compression';

/**
 * Mengompresi File gambar menjadi dataURL JPEG agar hemat kuota
 * penyimpanan Supabase dan unggahan tetap cepat.
 */
export async function compressToDataUrl(file) {
  const options = {
    maxSizeMB: 0.3,
    maxWidthOrHeight: 1280,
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
