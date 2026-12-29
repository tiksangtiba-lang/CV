import type { PhotoShape } from '../types/cvforge';

const MAX_RAW_IMAGE_BYTES = 10 * 1024 * 1024; // Accept phone photos up to 10MB and resize cleanly

export const PAS_FOTO_BACKDROPS = [
  { id: '', label: 'Original', labelId: 'Asli', color: 'transparent' },
  { id: '#b91c1c', label: 'Red', labelId: 'Merah', color: '#b91c1c' },
  { id: '#1d4ed8', label: 'Blue', labelId: 'Biru', color: '#1d4ed8' },
  { id: '#ffffff', label: 'White', labelId: 'Putih', color: '#ffffff' },
  { id: '#e2e8f0', label: 'Gray', labelId: 'Abu', color: '#e2e8f0' },
];

export async function processImageFile(
  file: File,
  opts: { maxWidth?: number; maxHeight?: number; keepTransparency?: boolean } = {},
): Promise<string> {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
    throw new Error('Format foto harus PNG, JPEG, atau WebP.');
  }
  if (file.size > MAX_RAW_IMAGE_BYTES) {
    throw new Error('Ukuran file maksimal 10 MB.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });

  // Resize & compress so profile photo saves quickly to server/Sheets and prints crisply in PDF
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gagal memuat gambar.'));
      el.src = rawDataUrl;
    });

    const maxW = opts.maxWidth ?? 600;
    const maxH = opts.maxHeight ?? 800;
    const ratio = Math.min(maxW / img.width, maxH / img.height, 1);
    const width = Math.max(1, Math.round(img.width * ratio));
    const height = Math.max(1, Math.round(img.height * ratio));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return rawDataUrl;

    if (!opts.keepTransparency && file.type !== 'image/png') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
    }
    ctx.drawImage(img, 0, 0, width, height);

    if (file.type === 'image/png' && opts.keepTransparency) {
      return canvas.toDataURL('image/png');
    }
    return canvas.toDataURL('image/jpeg', 0.88);
  } catch {
    return rawDataUrl;
  }
}

export function getPhotoDimensionsCss(shape: PhotoShape = '3x4', size: 'sm' | 'md' | 'lg' = 'md'): string {
  if (shape === '3x4') {
    if (size === 'sm') return 'w-14 h-[74px] rounded-md';
    if (size === 'lg') return 'w-24 h-32 rounded-lg';
    return 'w-[68px] h-[90px] rounded-md';
  }
  if (shape === 'circle') {
    if (size === 'sm') return 'w-16 h-16 rounded-full';
    if (size === 'lg') return 'w-28 h-28 rounded-full';
    return 'w-20 h-20 rounded-full';
  }
  if (size === 'sm') return 'w-16 h-16 rounded-lg';
  if (size === 'lg') return 'w-28 h-28 rounded-2xl';
  return 'w-20 h-20 rounded-xl';
}
