import { useEffect, useState } from 'react';
import { Idb, result } from '../data/idb';
import { choose } from './picker.web';

/** Photos live in the browser's storage under made-up names. public/boot.js reads this too. */
interface Saved { type: string; bytes: ArrayBuffer }
const db = new Idb('fitbritt-photos', ['photos']);
const urls = new Map<string, string>();
const LONGEST = 1600;

const read = (name: string) => db.retry(['photos'], 'readonly', (store) => result(store('photos').get(name))) as Promise<Saved | undefined>;
const save = (name: string, photo: Saved) => db.retry(['photos'], 'readwrite', async (store) => { store('photos').put(photo, name); });

async function load(name: string): Promise<string | null> {
  if (!urls.has(name)) {
    const p = await read(name);
    if (p && !urls.has(name)) urls.set(name, URL.createObjectURL(new Blob([p.bytes], { type: p.type })));
  }
  return urls.get(name) ?? null;
}

// The address is kept in state, because React Compiler would remember a plain lookup from before it had loaded.
export function usePhotoUri(name: string): string | null {
  const [found, setFound] = useState<{ name: string; url: string | null } | null>(null);
  useEffect(() => {
    let gone = false;
    load(name).then((url) => { if (!gone) setFound({ name, url }); }, () => undefined);
    return () => { gone = true; };
  }, [name]);
  return found?.name === name ? found.url : null;
}

/** Redraws the picture smaller. That also drops the place and time hidden inside photo files. */
async function shrink(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, LONGEST / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(image.naturalWidth * scale);
    canvas.height = Math.round(image.naturalHeight * scale);
    canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => { canvas.toBlob(r, 'image/jpeg', 0.8); });
    if (!blob) throw new Error();
    return blob;
  } catch { throw new Error('That picture couldn’t be opened. Try a different one.'); } finally { URL.revokeObjectURL(url); }
}

export async function pickPhoto(from: 'camera' | 'library'): Promise<string | null> {
  const file = await choose('image/*', from === 'camera');
  if (!file) return null;
  const blob = await shrink(file);
  const name = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}.jpg`;
  await save(name, { type: blob.type, bytes: await blob.arrayBuffer() });
  return name;
}

const forget = (name: string) => { const url = urls.get(name); if (url) URL.revokeObjectURL(url); urls.delete(name); };
export async function deletePhotoFile(name: string | null | undefined): Promise<void> {
  if (!name) return;
  forget(name);
  await db.retry(['photos'], 'readwrite', async (store) => { store('photos').delete(name); });
}
export async function deleteAllPhotos(): Promise<void> {
  [...urls.keys()].forEach(forget);
  await db.clear();
}

const toBase64 = (bytes: ArrayBuffer) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(new Blob([bytes]));
});
export async function readPhotos(names: string[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const name of names) { const p = await read(name); if (p) out[name] = await toBase64(p.bytes); }
  return out;
}
export async function writePhotos(photos: Record<string, string>): Promise<void> {
  for (const [name, data] of Object.entries(photos)) {
    const type = /\.png$/i.test(name) ? 'image/png' : /\.webp$/i.test(name) ? 'image/webp' : /\.heic$/i.test(name) ? 'image/heic' : 'image/jpeg';
    forget(name);
    await save(name, { type, bytes: Uint8Array.from(atob(data), (c) => c.charCodeAt(0)).buffer });
  }
}
