import { createBackup, parseBackup, photoNames, restoreBackup } from '../data/backup';
import type { Snapshot, Store } from '../data/store';
import { toKey } from '../domain/dates';
import { keepCopy } from './database.web';
import { readPhotos, writePhotos } from './photos.web';
import { choose } from './picker.web';
import { isApple } from './platform.web';
import { remember } from './small.web';

export const clearExports = () => {};

function download(file: File) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

/** Hands the file to the iPhone's share sheet, which has Save to Files. Elsewhere it downloads. */
async function saveFile(file: File): Promise<boolean> {
  if (isApple() && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true; } catch (e) {
      if ((e as Error).name === 'AbortError') return false;
    }
  }
  download(file);
  return true;
}

export async function exportBackup(s: Snapshot, includePhotos: boolean): Promise<boolean> {
  const json = JSON.stringify(createBackup(s, includePhotos ? await readPhotos(photoNames(s)) : {}));
  const saved = await saveFile(new File([json], `fitbritt-backup-${toKey(new Date())}.json`, { type: 'application/json' }));
  if (saved) remember('last-backup', new Date().toISOString());
  return saved;
}

/** Returns false when the person backs out of the file picker. */
export async function importBackup(store: Store): Promise<boolean> {
  const file = await choose('.json,application/json');
  if (!file) return false;
  const backup = parseBackup(await file.text());
  await keepCopy(store, 'restore');
  await writePhotos(backup.photos); // First, so a restore never points at photos that aren't there.
  await restoreBackup(store, backup);
  return true;
}

export async function shareText(message: string): Promise<'shared' | 'copied'> {
  if (navigator.share) {
    try { await navigator.share({ text: message }); return 'shared'; } catch (e) { if ((e as Error).name === 'AbortError') return 'shared'; }
  }
  await navigator.clipboard.writeText(message);
  return 'copied';
}

export async function saveJson(name: string, data: unknown): Promise<void> {
  await saveFile(new File([JSON.stringify(data, null, 2)], name, { type: 'application/json' }));
}
