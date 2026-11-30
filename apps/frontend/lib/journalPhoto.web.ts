import type { JournalPhoto } from './journal';
// Explicit file selection only. Re-encoding strips the source file's EXIF/location metadata.
export async function importJournalPhoto(file: File): Promise<JournalPhoto> {
  if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024) throw new Error('Choose a JPEG, PNG or WebP photo up to 8 MB.');
  const url = URL.createObjectURL(file);
  try {
    const img = new window.Image(); img.src = url; await img.decode();
    const scale = Math.min(1, 1000 / Math.max(img.width,img.height));
    const canvas = document.createElement('canvas'); canvas.width = Math.max(1,Math.round(img.width*scale)); canvas.height = Math.max(1,Math.round(img.height*scale));
    const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Photo processing unavailable.');
    ctx.fillStyle = 'white'; ctx.fillRect(0,0,canvas.width,canvas.height); ctx.drawImage(img,0,0,canvas.width,canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg',0.65);
    if (dataUrl.length > 400000) throw new Error('This photo is too detailed for local storage. Choose a smaller photo.');
    return { dataUrl, caption: '' };
  } finally { URL.revokeObjectURL(url); }
}
