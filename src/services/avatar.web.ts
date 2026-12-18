import { choose } from './picker.web';

const SIZE = 512;

/** A square profile picture, redrawn small. Redrawing also drops the place and time hidden inside photo files. */
export async function pickAvatar(): Promise<Blob | null> {
  const file = await choose('image/*');
  if (!file) return null;
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = Math.min(SIZE, side);
    canvas.getContext('2d')!.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => { canvas.toBlob(r, 'image/jpeg', 0.85); });
    if (!blob) throw new Error();
    return blob;
  } catch { throw new Error('That picture couldn’t be opened. Try a different one.'); } finally { URL.revokeObjectURL(url); }
}
